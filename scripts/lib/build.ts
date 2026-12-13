import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";
import { cssBlock, normalizeValues, pieceFiles, sharedFiles, type Piece } from "../../src/core/index.ts";
import { camel } from "../../src/core/names.ts";
import { tokensCss } from "../../src/tokens/index.ts";
import type { Manifest } from "./manifest.ts";
import { writeFolders, type Folder } from "./output.ts";
import { checkUses } from "./uses.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const OUR_PIECES = join(ROOT, "src/pieces");

export interface BuildOptions {
  /** The folder that holds one folder per piece: the library's own when left out. One that is named must have a piece in it. */
  readonly pieces?: string | undefined;
  readonly out: string;
}

/** Folders every page shares. A piece with one of these names would overwrite it. */
const SHARED = ["tokens", "fonts"];

/** Builds the tokens, the fonts and every piece. Nothing is written until all of it is built. */
export async function build({ pieces, out }: BuildOptions): Promise<Manifest[]> {
  const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { version: string };
  const sources = findPieces(pieces ?? OUR_PIECES);
  if (pieces !== undefined && sources.length === 0) throw new Error(`${pieces} has no piece in it: a piece is a folder with a piece.ts`);
  const folders = [tokensFolder(version), fontsFolder(version)];
  const loaded = await Promise.all(sources.map(async (folder) => ({ folder, piece: await loadPiece(folder) })));
  checkUses(loaded.map(({ piece }) => piece));
  for (const { folder, piece } of loaded) folders.push(await pieceFolder(folder, piece));
  return writeFolders(out, folders);
}

/** A piece is a folder with a piece.ts in it. Sorted, so the order never depends on the disk. */
function findPieces(pieces: string): string[] {
  if (!existsSync(pieces)) return [];
  return readdirSync(pieces)
    .sort()
    .map((name) => join(pieces, name))
    .filter((folder) => existsSync(join(folder, "piece.ts")));
}

const header = (name: string, version: string): string => `/*! xpui ${name} ${version} */\n`;

function tokensFolder(version: string): Folder {
  const css = header("tokens", version) + tokensCss() + "\n" + readFileSync(join(ROOT, "src/tokens/grain.css"), "utf8");
  return { name: "tokens", version, files: { [basename(sharedFiles.tokens)]: css } };
}

/** The licence text travels with the font files: that is the one condition their licence sets. */
function fontsFolder(version: string): Folder {
  const source = join(ROOT, "src/fonts");
  const files: Record<string, string | Uint8Array> = {};
  for (const name of readdirSync(source).sort()) {
    const contents = readFileSync(join(source, name));
    if (name === "fonts.css") files[basename(sharedFiles.fonts)] = header("fonts", version) + contents.toString("utf8");
    else files[name] = contents;
  }
  return { name: "fonts", version, files };
}

async function loadPiece(folder: string): Promise<Piece> {
  const { piece } = (await import(pathToFileURL(resolve(folder, "piece.ts")).href)) as { piece: Piece };
  if (piece.name !== basename(folder)) throw new Error(`${folder}: the piece inside is named "${piece.name}"`);
  if (SHARED.includes(piece.name)) throw new Error(`${folder}: "${piece.name}" is the name of a shared folder. Give the piece another`);
  return piece;
}

async function pieceFolder(folder: string, piece: Piece): Promise<Folder> {
  const banner = header(piece.name, piece.version);
  const module = resolve(folder, piece.files.module);
  const files = pieceFiles(piece.name);
  const defaults = cssBlock(piece, normalizeValues(piece, {}), `:where(.xpui-${piece.name})`);

  const css = await tidyCss(defaults + readFileSync(join(folder, piece.files.css), "utf8"));
  const scripts = scriptEntries(piece.name, module);
  const esm = await bundle(scripts.esm);
  const classic = await bundle(scripts.classic);

  return {
    name: piece.name,
    version: piece.version,
    files: {
      [basename(files.css)]: banner + css,
      [basename(files.module)]: banner + esm,
      [basename(files.classic)]: banner + classic,
    },
    uses: piece.uses ?? [],
    needs: [basename(sharedFiles.fonts), basename(sharedFiles.tokens)], // the sheets the html export links before the piece's own
  };
}

export interface ScriptEntry {
  readonly contents: string;
  readonly options: esbuild.BuildOptions;
}

/**
 * A piece's two scripts as esbuild entries: the module, and the classic script. The release check
 * (scripts/release/check.mjs) bundles the same two, with bundleEntry, to see which files go out with a free piece.
 * root is the repo they resolve from: this one unless a check names another.
 */
export const scriptEntries = (name: string, module: string, root: string = ROOT): { esm: ScriptEntry; classic: ScriptEntry } => ({
  esm: { contents: `export * from ${JSON.stringify(module)};`, options: { format: "esm" } },
  classic: { contents: classicEntry(name, module, join(root, "src/core/runtime/index.ts")), options: { format: "iife", minify: true } },
});

/**
 * The classic script is the module plus what a module leaves to its importer: a name, and mounting. The check comes first
 * because a theme can print the same script tag once per section, and a second run would answer every press twice.
 */
const classicEntry = (name: string, module: string, runtime: string): string =>
  `import { defaults, mount } from ${JSON.stringify(module)};
import { autoMount } from ${JSON.stringify(runtime)};
const pieces = (globalThis.XPUI ??= {});
if (!pieces.${camel(name)}) {
  pieces.${camel(name)} = { defaults, mount };
  autoMount(${JSON.stringify(name)}, mount);
}`;

/** The parameter lists, the looks and the exports: kilobytes that only the studio page and the build need. */
const STUDIO_ONLY = /^src\/(?:tokens\/(?!motion\.ts)|core\/(?!runtime\/|spring\.ts|names\.ts))/;

/** Bundles one entry the way every piece script is bundled. The paths in its metafile are from the top of root. */
export const bundleEntry = ({ contents, options }: ScriptEntry, root: string = ROOT) =>
  esbuild.build({
    ...options,
    stdin: { contents, resolveDir: root, sourcefile: "entry.ts" },
    absWorkingDir: root,
    bundle: true,
    metafile: true,
    write: false,
    target: "es2022",
    charset: "utf8",
    logLevel: "silent",
  });

async function bundle(entry: ScriptEntry): Promise<string> {
  const result = await bundleEntry(entry);
  const stray = Object.keys(result.metafile!.inputs).find((input) => STUDIO_ONLY.test(input));
  const demo = Object.keys(result.metafile!.inputs).find((input) => /(?:^|\/)demo\.ts$/.test(input));
  if (demo) throw new Error(`${demo} would ship to every visitor. A demo is for the library's own site, and nothing a piece is made of may import it`);
  if (stray) throw new Error(`${stray} would ship to every visitor. A module may import src/core/runtime, src/core/spring.ts and src/tokens/motion.ts`);
  return result.outputFiles![0]!.text;
}

/** Drops the comments and keeps the layout: people read this file and paste from it. */
const tidyCss = async (css: string): Promise<string> => (await esbuild.transform(css, { loader: "css", charset: "utf8" })).code;
