import { lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describeFile, MANIFEST, type Manifest } from "./manifest.ts";

/** One folder of the build, before it is on disk. */
export interface Folder {
  readonly name: string;
  readonly version: string;
  readonly files: Readonly<Record<string, string | Uint8Array>>;
  /** Only a piece has these: they go into its manifest as they are. */
  readonly uses?: readonly string[];
  readonly needs?: readonly string[];
}

/** Where the new folders are written, beside the ones they replace. The name is ours alone, so it can always be cleared. */
const STAGE = ".xpui-build";

/**
 * Replaces the folders, once every one of them is known to be ours. They are written in full first and only then renamed
 * into place, so a build that dies at any point leaves each folder whole or missing, and the next build can carry on.
 */
export function writeFolders(out: string, folders: readonly Folder[]): Manifest[] {
  for (const { name } of folders) checkOwnership(out, name);
  const stage = join(out, STAGE);
  rmSync(stage, { recursive: true, force: true });
  try {
    const manifests = folders.map((folder) => writeFolder(join(stage, folder.name), folder));
    for (const { name } of folders) {
      if (isThere(join(out, name))) renameSync(join(out, name), join(stage, `${name}.old`));
      renameSync(join(stage, name), join(out, name));
    }
    return manifests;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

/** Folders that an earlier build wrote and this one did not. Nothing deletes them: the piece may only have moved. */
export const leftovers = (out: string, built: readonly Manifest[]): string[] =>
  readdirSync(out)
    .filter((name) => !built.some((manifest) => manifest.name === name) && readManifest(join(out, name))?.name === name)
    .sort();

/**
 * Throws unless the folder is missing, empty, or holds nothing but what an earlier build of it wrote. `--out` can point
 * anywhere, and a site's `assets/fonts` must never be taken for ours.
 */
function checkOwnership(out: string, name: string): void {
  const path = join(out, name);
  if (!isThere(path)) return;
  if (!lstatSync(path).isDirectory()) throw new Error(`${path} is a link or a file, which this build did not write. Nothing was changed: choose another --out`);
  const manifest = readManifest(path);
  const ours = new Set(manifest?.name === name ? [MANIFEST, ...manifest.files.map(({ file }) => file)] : []);
  const strange = readdirSync(path, { withFileTypes: true }).find((entry) => !entry.isFile() || !ours.has(entry.name));
  if (strange) throw new Error(`${path} holds "${strange.name}", which this build did not write. Nothing was changed: choose another --out`);
}

/** Also true for a link that leads nowhere, which `existsSync` calls missing. */
const isThere = (path: string): boolean => lstatSync(path, { throwIfNoEntry: false }) !== undefined;

function writeFolder(path: string, { name, version, files, uses, needs }: Folder): Manifest {
  mkdirSync(path, { recursive: true });
  const described = Object.entries(files).map(([file, contents]) => {
    const bytes = typeof contents === "string" ? Buffer.from(contents) : contents;
    writeFileSync(join(path, file), bytes);
    return describeFile(file, bytes);
  });
  const manifest: Manifest = { name, version, files: described, ...(uses && { uses }), ...(needs && { needs }) };
  writeFileSync(join(path, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

/** Undefined for a missing manifest, and for someone else's manifest.json. */
function readManifest(folder: string): Manifest | undefined {
  try {
    const read = JSON.parse(readFileSync(join(folder, MANIFEST), "utf8")) as Partial<Manifest> | null;
    return Array.isArray(read?.files) ? (read as Manifest) : undefined;
  } catch {
    return undefined;
  }
}
