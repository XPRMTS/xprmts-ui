import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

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
