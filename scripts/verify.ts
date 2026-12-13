import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { compare, lacking, type Manifest } from "./lib/manifest.ts";

/**
 * Proves that the files a site copied are the files we built.
 *
 *   npm run verify -- <folder of copies> <manifest.json> [more manifests] [--partial]
 *
 * Every file of every manifest must be there, unchanged, and no other `xpui-` file beside them. `--partial` is for a site
 * that took only some of the files: a missing one is then named, but it does not fail.
 *
 * A manifest that names the shared stylesheets its piece needs, or the pieces inside it, is also held to those: a copy
 * that lacks one is named with the reason and fails, `--partial` or not, because a piece without them does not look
 * right. Manifests from before that was recorded ask for nothing.
 */
const { values, positionals } = parseArgs({ allowPositionals: true, options: { partial: { type: "boolean", default: false } } });
const [folder, ...paths] = positionals;
if (!folder || paths.length === 0) {
  console.error("usage: npm run verify -- <folder of copies> <manifest.json> [more manifests] [--partial]");
  process.exit(2);
}

const manifests = paths.map((path) => JSON.parse(readFileSync(path, "utf8")) as Manifest);
const results = compare(manifests, folder);
for (const { file, verdict } of results) console.log(`${verdict.padEnd(8)} ${file}`);

const lacks = lacking(manifests, folder);
for (const { files, why } of lacks) console.log(`${"needed".padEnd(8)} ${files.join(", ")}  ${why}`);

const fine = values.partial ? ["matches", "missing"] : ["matches"];
const proved = results.some(({ verdict }) => verdict === "matches") && results.every(({ verdict }) => fine.includes(verdict)) && lacks.length === 0;
const names = manifests.map(({ name, version }) => `${name} ${version}`).join(", ");
console.log(proved ? `ok: the copies are ${names}` : `FAIL: these are not clean copies of ${names}`);
process.exitCode = proved ? 0 : 1;
