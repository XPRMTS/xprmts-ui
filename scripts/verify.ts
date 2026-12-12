import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { compare, type Manifest } from "./lib/manifest.ts";

/**
 * Proves that the files a site copied are the files we built.
 *
 *   npm run verify -- <folder of copies> <manifest.json> [more manifests] [--partial]
 *
 * Every file of every manifest must be there, unchanged, and no other `xpui-` file beside them. `--partial` is for a site
 * that took only some of the files: a missing one is then named, but it does not fail.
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

const fine = values.partial ? ["matches", "missing"] : ["matches"];
const proved = results.some(({ verdict }) => verdict === "matches") && results.every(({ verdict }) => fine.includes(verdict));
const names = manifests.map(({ name, version }) => `${name} ${version}`).join(", ");
console.log(proved ? `ok: the copies are ${names}` : `FAIL: these are not clean copies of ${names}`);
process.exitCode = proved ? 0 : 1;
