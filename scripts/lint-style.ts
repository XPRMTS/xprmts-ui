import { existsSync } from "node:fs";
import { lintable, lintFile } from "./lint/index.ts";

/**
 * The house style, as far as a machine can decide it. docs/house-style.md lists the rules, and who checks the rest.
 *
 *   npm run lint:style
 *   npm run lint:style -- src/pieces/lamp
 */
const DEFAULT = ["src/pieces", "src/behaviours", "src/core/runtime", "test/fixtures/pieces"];

const asked = process.argv.slice(2);
const missing = asked.filter((folder) => !existsSync(folder));
if (missing.length > 0) throw new Error(`no such folder: ${missing.join(", ")}`);

const files = (asked.length > 0 ? asked : DEFAULT.filter((folder) => existsSync(folder))).flatMap(lintable);
const failures = files.flatMap(lintFile);
for (const { file, line, rule, says, detail } of failures) console.error(`${file}:${line}  ${rule}  ${detail}\n    ${says}`);
console.log(`lint:style: ${files.length} files, ${failures.length} failures`);
process.exitCode = failures.length > 0 ? 1 : 0;
