import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { gzipSync } from "node:zlib";
import { pieceFiles, sharedFiles } from "../../src/core/built-files.ts";

export const MANIFEST = "manifest.json";

export interface ManifestFile {
  readonly file: string;
  readonly sha256: string;
  readonly bytes: number;
  readonly gzip: number;
}

export interface Manifest {
  readonly name: string;
  readonly version: string;
  readonly files: readonly ManifestFile[];
  /** The pieces inside this one, each after the pieces inside it, as the piece names them. Not in a manifest written before this was recorded, or in a shared folder's. */
  readonly uses?: readonly string[];
  /** The shared stylesheets a page links before this piece's own, by file name, in the order it links them. Same absences as `uses`. */
  readonly needs?: readonly string[];
}

const sha256 = (contents: Uint8Array): string => createHash("sha256").update(contents).digest("hex");

export function describeFile(file: string, contents: Uint8Array): ManifestFile {
  return { file, sha256: sha256(contents), bytes: contents.length, gzip: gzipSync(contents, { level: 9 }).length };
}

export type Verdict = "matches" | "differs" | "missing" | "unknown";

/**
 * Holds a folder of copies against the manifests of what should be in it. A site's own files are none of our business,
 * but one that carries our prefix and that no manifest lists is an old copy, or somebody's edit under a new name.
 */
export function compare(manifests: readonly Manifest[], folder: string): { file: string; verdict: Verdict }[] {
  const listed = manifests.flatMap(({ files }) => files);
  const known = new Set(listed.map(({ file }) => file));
  const strange = readdirSync(folder).filter((file) => file.startsWith("xpui-") && !known.has(file)).sort();
  return [
    ...listed.map(({ file, sha256: expected }) => {
      const path = join(folder, file);
      if (!existsSync(path)) return { file, verdict: "missing" as const };
      return { file, verdict: sha256(readFileSync(path)) === expected ? ("matches" as const) : ("differs" as const) };
    }),
    ...strange.map((file) => ({ file, verdict: "unknown" as const })),
  ];
}

/** What a piece needs that is not one of its own files: a file that should be in the folder, and who needs it and why. */
export interface Lack {
  readonly files: readonly string[];
  readonly why: string;
}

const REASONS: Readonly<Record<string, string>> = {
  [basename(sharedFiles.tokens)]: "for colours, type and motion",
  [basename(sharedFiles.fonts)]: "for the typefaces",
};

/**
 * What the manifests say the pieces need and the folder does not have: the shared stylesheets they name, and the pieces
 * they have inside them. A piece inside is missing when its stylesheet is not in the folder (its script is bundled into
 * the outer piece's); the manifest of that piece, when it is given, judges its other files. A manifest without `needs` and `uses` asks for nothing.
 */
export function lacking(manifests: readonly Manifest[], folder: string): Lack[] {
  const there = (file: string): boolean => existsSync(join(folder, file));
  const sheets = new Map<string, string[]>();
  const inside = new Map<string, string[]>();
  for (const { name, needs, uses } of manifests) {
    for (const file of Array.isArray(needs) ? needs : []) sheets.set(file, [...(sheets.get(file) ?? []), name]);
    for (const used of Array.isArray(uses) ? uses : []) inside.set(used, [...(inside.get(used) ?? []), name]);
  }
  const sheetsLacking = [...sheets].filter(([file]) => !there(file)).map(([file, by]): Lack => ({ files: [file], why: `used by ${by.join(", ")} ${REASONS[file] ?? ""}`.trim() }));
  const insideLacking = [...inside].flatMap(([used, by]): Lack[] => {
    // A page links the inner stylesheet; the inner script is bundled into the outer one.
    const css = basename(pieceFiles(used).css);
    return there(css) ? [] : [{ files: [css], why: `"${used}" is inside ${by.join(", ")}, and its stylesheet is not here` }];
  });
  return [...sheetsLacking, ...insideLacking];
}
