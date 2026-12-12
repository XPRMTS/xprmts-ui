import { parseArgs } from "node:util";
import { build } from "./lib/build.ts";
import { leftovers } from "./lib/output.ts";

/**
 *   npm run build
 *   npm run build -- --pieces test/fixtures/pieces --out /tmp/xpui
 */
const { values } = parseArgs({
  options: {
    pieces: { type: "string" },
    out: { type: "string", default: "dist" },
  },
});

const built = await build(values);
for (const { name, version, files } of built) {
  console.log(`${name} ${version}`);
  for (const { file, bytes, gzip } of files) console.log(`  ${file.padEnd(34)} ${String(bytes).padStart(7)} B  ${String(gzip).padStart(6)} B gzipped`);
}
for (const name of leftovers(values.out, built)) console.warn(`${name}: left from an earlier build, not built now. Delete ${values.out}/${name} if the piece is gone`);
