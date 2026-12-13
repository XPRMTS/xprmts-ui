import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs, { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, mock, test } from "node:test";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import { build } from "../scripts/lib/build.ts";
import type { Manifest } from "../scripts/lib/manifest.ts";
import { render } from "../src/core/index.ts";
import { piece as lamp } from "./fixtures/pieces/lamp/piece.ts";

const ROOT = join(import.meta.dirname, "..");
const work = mkdtempSync(join(tmpdir(), "xpui-build-"));
const out = join(work, "one");

before(async () => {
  await build({ pieces: join(import.meta.dirname, "fixtures/pieces"), out });
});
after(() => rmSync(work, { recursive: true }));

const filesIn = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => statSync(join(folder, file)).isFile())
    .sort();

const manifestOf = (name: string): Manifest => JSON.parse(readFileSync(join(out, name, "manifest.json"), "utf8")) as Manifest;

test("two builds are the same, byte for byte", async () => {
  const again = join(work, "two");
  await build({ pieces: join(import.meta.dirname, "fixtures/pieces"), out: again });
  assert.deepEqual(filesIn(again), filesIn(out));
  for (const file of filesIn(out)) assert.ok(readFileSync(join(out, file)).equals(readFileSync(join(again, file))), file);
});

test("every stylesheet and script opens with its name and version", () => {
  const generated = filesIn(out).filter((file) => /\.(?:css|js)$/.test(file));
  assert.equal(generated.length, 5);
  for (const file of generated) {
    const [folder] = file.split("/");
    assert.equal(readFileSync(join(out, file), "utf8").split("\n")[0], `/*! xpui ${folder} ${manifestOf(folder!).version} */`);
  }
});

test("a manifest lists every file of its folder", () => {
  for (const folder of readdirSync(out)) {
    const listed = manifestOf(folder).files.map(({ file }) => file).sort();
    assert.deepEqual([...listed, "manifest.json"].sort(), readdirSync(join(out, folder)).sort());
  }
});

test("the files the html export links to exist", () => {
  const links = [...render(lamp, {}, "html", { base: "" }).matchAll(/(?:href|src)="([^"]+)"/g)].map(([, path]) => path!);
  assert.equal(links.length, 4);
  for (const path of links) assert.ok(statSync(join(out, path)).isFile(), path);
});

test("the stylesheet carries the defaults of the parameter list, easy to override", () => {
  const css = readFileSync(join(out, "lamp/xpui-lamp.css"), "utf8");
  assert.match(css, /:where\(\.xpui-lamp\) \{\n {2}--xpui-lamp-size: 240px;\n {2}--xpui-lamp-glow: var\(--xpui-flame-glow\);/);
});

test("the module exports mount and its defaults, and does nothing on import", async () => {
  const module = (await import(pathToFileURL(join(out, "lamp/xpui-lamp.js")).href)) as Record<string, unknown>;
  assert.deepEqual(Object.keys(module).sort(), ["defaults", "mount"]);
});

test("the classic script joins XPUI beside other pieces, mounts by itself, and can be printed twice", () => {
  const source = readFileSync(join(out, "lamp/xpui-lamp-classic.js"), "utf8");
  let searches = 0;
  const document = { readyState: "interactive", querySelectorAll: () => (searches++, []) };
  const window: Record<string, unknown> = { document, XPUI: { other: true } };
  runInNewContext(source, window);
  runInNewContext(source, window);
  assert.deepEqual(Object.keys(window["XPUI"] as object), ["other", "lamp"]);
  assert.equal(searches, 1);
});

/** The stand-in piece in another folder, with its imports still pointing here. */
function lampCopy(pieces: string, name: string, change: (source: string) => string): void {
  cpSync(join(import.meta.dirname, "fixtures/pieces/lamp"), join(pieces, name), { recursive: true });
  for (const file of ["lamp.ts", "piece.ts"]) {
    const path = join(pieces, name, file);
    writeFileSync(path, change(readFileSync(path, "utf8").replaceAll("../../../../src", join(ROOT, "src"))));
  }
}

test("a module that drags the studio's side of the library along does not build", async () => {
  const pieces = join(work, "greedy-pieces");
  lampCopy(pieces, "lamp", (source) => source.replace("tokens/motion.ts", "tokens/index.ts"));
  await assert.rejects(build({ pieces, out: join(work, "greedy") }), /src\/tokens\/\S+ would ship to every visitor/);
});

test("a piece that has its demo inside does not build", async () => {
  const pieces = join(work, "acting-pieces");
  lampCopy(pieces, "lamp", (source) => `import { demo } from "./demo.ts";\nexport const acts = demo;\n${source}`);
  writeFileSync(join(pieces, "lamp/demo.ts"), "export const demo = { play: 1 };");
  await assert.rejects(build({ pieces, out: join(work, "acting") }), /lamp\/demo\.ts would ship to every visitor/);
});

test("the build never clears a folder it did not write, and then writes nothing at all", async () => {
  const pieces = join(import.meta.dirname, "fixtures/pieces");
  const refused: readonly (readonly [string, string])[] = [
    ["tokens/looks.ts", "{}"], // --out src
    ["fonts/brand.woff2", "{}"], // --out <site>/assets
    ["lamp/manifest.json", `{ "name": "Our web app", "icons": [] }`], // a site's own manifest
    ["lamp/manifest.json", `{ "name": "fonts", "files": [] }`], // one of ours, from another folder
  ];
  for (const [i, [file, contents]] of refused.entries()) {
    const site = join(work, `site-${i}`);
    mkdirSync(join(site, file, ".."), { recursive: true });
    writeFileSync(join(site, file), contents);
    await assert.rejects(build({ pieces, out: site }), /which this build did not write/);
    assert.deepEqual(filesIn(site), [file]);
    assert.equal(readFileSync(join(site, file), "utf8"), contents);
  }

  // one stranger among our own files is enough
  const mixed = join(work, "mixed");
  await build({ pieces, out: mixed });
  await build({ pieces, out: mixed });
  writeFileSync(join(mixed, "fonts/brand.woff2"), "theirs");
  await assert.rejects(build({ pieces, out: mixed }), /holds "brand\.woff2"/);
  assert.equal(readFileSync(join(mixed, "fonts/brand.woff2"), "utf8"), "theirs");
});

test("a link in the way is refused, even one that leads nowhere, and nothing is written", async () => {
  const pieces = join(import.meta.dirname, "fixtures/pieces");
  for (const target of [join(work, "nowhere"), join(out, "fonts")]) {
    const site = mkdtempSync(join(work, "linked-"));
    symlinkSync(target, join(site, "fonts"));
    await assert.rejects(build({ pieces, out: site }), /fonts is a link or a file, which this build did not write/);
    assert.deepEqual(readdirSync(site), ["fonts"]);
  }
});

/** Every file of a folder with what is in it, so that two folders are the same only byte for byte. */
const contentsOf = (folder: string): ReadonlyMap<string, string> => new Map(filesIn(folder).map((file) => [file, readFileSync(join(folder, file), "base64")]));

test("the library's own pieces build, every one, and a second build over the first is the same, byte for byte", async () => {
  const site = join(work, "library");
  const built = await build({ out: site });
  const pieces = readdirSync(join(ROOT, "src/pieces")).filter((name) => existsSync(join(ROOT, "src/pieces", name, "piece.ts")));
  assert.ok(pieces.length > 1);
  assert.deepEqual(readdirSync(site).sort(), ["fonts", "tokens", ...pieces].sort());
  for (const { name, files } of built) assert.deepEqual(readdirSync(join(site, name)).sort(), [...files.map(({ file }) => file), "manifest.json"].sort(), name);

  const first = contentsOf(site);
  await build({ out: site });
  const second = contentsOf(site);
  assert.deepEqual([...second.keys()], [...first.keys()]);
  for (const [file, contents] of first) assert.ok(second.get(file) === contents, file);
});

test("a build killed at any point leaves whole folders, and the next build carries on", async () => {
  // two samples beside the two shared folders, in an older and a newer version: how often it is killed depends on the number of files, not on the library
  const [older, newer] = ["1.0.0", "1.1.0"].map((version) => {
    const pieces = join(work, `killed-pieces-${version}`);
    for (const name of ["lamp", "torch"]) {
      lampCopy(pieces, name, (source) => source.replace('name: "lamp"', `name: "${name}"`).replaceAll("--xpui-lamp-", `--xpui-${name}-`).replace('version: "1.0.0"', `version: "${version}"`));
    }
    return { pieces, out: join(work, `killed-whole-${version}`) };
  }) as [{ pieces: string; out: string }, { pieces: string; out: string }];
  await build(older);
  await build(newer);
  const [was, is] = [contentsOf(older.out), contentsOf(newer.out)];
  assert.deepEqual(readdirSync(newer.out), ["fonts", "lamp", "tokens", "torch"]);
  for (const name of ["lamp", "torch"]) for (const [file, contents] of is) if (file.startsWith(`${name}/`)) assert.notEqual(contents, was.get(file), `${file} tells the two versions apart`);

  const names = ["mkdirSync", "writeFileSync", "renameSync", "rmSync"] as const;
  const site = join(work, "killed");
  const stopped = new Set<string>();
  const part = (all: ReadonlyMap<string, string>, folder: string): [string, string][] => [...all].filter(([file]) => file.startsWith(`${folder}/`));
  let survived = false;
  for (let steps = 0; !survived; steps++) {
    rmSync(site, { recursive: true, force: true });
    cpSync(older.out, site, { recursive: true });
    let left = steps;
    let at = "";
    const patches = names.map((name) => {
      const real = fs[name] as (...args: unknown[]) => unknown;
      return mock.method(fs, name, (...args: unknown[]) => {
        if (left-- <= 0) {
          at ||= name;
          throw new Error("killed");
        }
        return real(...args);
      });
    });
    syncBuiltinESMExports();
    survived = await build({ pieces: newer.pieces, out: site }).then(() => true, (error: Error) => (assert.equal(error.message, "killed"), false));
    for (const patch of patches) patch.mock.restore();
    syncBuiltinESMExports();
    if (at) stopped.add(at);

    const there = contentsOf(site);
    for (const folder of readdirSync(site).filter((name) => !name.startsWith("."))) {
      const found = JSON.stringify(part(there, folder));
      const isWhole = [was, is].some((all) => JSON.stringify(part(all, folder)) === found);
      assert.ok(isWhole, `${folder}, killed at ${at} after ${steps} steps, holds ${part(there, folder).map(([file]) => file).join(", ") || "nothing"}`);
    }
    await build({ pieces: newer.pieces, out: site });
    assert.deepEqual(contentsOf(site), is);
  }
  assert.deepEqual([...stopped].sort(), [...names].sort(), "it was killed at every kind of step");
});

const runBuild = (...more: string[]): { status: number | null; stdout: string; stderr: string } =>
  spawnSync(process.execPath, ["scripts/build.ts", ...more], { cwd: ROOT, encoding: "utf8" });

test("a folder of pieces that has none in it fails, and nothing is written", () => {
  const site = join(work, "mistyped");
  for (const pieces of ["test/fixtures/peices", "test/fixtures"]) {
    const { status, stderr } = runBuild("--pieces", pieces, "--out", site);
    assert.equal(status, 1);
    assert.match(stderr, /has no piece in it/);
    assert.equal(existsSync(site), false);
  }
});

test("a folder left from an earlier build is named and kept, and a site's own is not mentioned", () => {
  const site = join(work, "leftover");
  cpSync(out, site, { recursive: true });
  mkdirSync(join(site, "app"));
  writeFileSync(join(site, "app/manifest.json"), `{ "name": "app", "icons": [] }`);
  assert.equal(runBuild("--pieces", "test/fixtures/pieces", "--out", site).stderr, "");
  const pieces = join(work, "renamed-pieces");
  lampCopy(pieces, "torch", (source) => source.replace('name: "lamp"', 'name: "torch"').replaceAll("--xpui-lamp-", "--xpui-torch-"));
  const { status, stderr } = runBuild("--pieces", pieces, "--out", site);
  assert.equal(status, 0);
  assert.match(stderr, /^lamp: left from an earlier build, not built now\. Delete \S+\/lamp if the piece is gone\n$/);
  assert.ok(existsSync(join(site, "lamp/xpui-lamp.css")));
});

test("a piece cannot take the name of a shared folder", async () => {
  for (const name of ["tokens", "fonts"]) {
    const pieces = join(work, `named-${name}`);
    lampCopy(pieces, name, (source) => source.replace('name: "lamp"', `name: "${name}"`).replaceAll("--xpui-lamp-", `--xpui-${name}-`));
    await assert.rejects(build({ pieces, out: join(work, "named") }), /is the name of a shared folder/);
  }
});

const verify = (folder: string, ...more: string[]): { status: number | null; stdout: string } =>
  spawnSync(process.execPath, ["scripts/verify.ts", folder, join(out, "lamp/manifest.json"), ...more], { cwd: ROOT, encoding: "utf8" });

const copyLamp = (into: string, files: readonly string[]): void => {
  for (const file of files) cpSync(join(out, "lamp", file), join(into, file));
};

test("verify passes a full set of clean copies, beside the site's own files", () => {
  const copies = join(work, "copies");
  copyLamp(copies, ["xpui-lamp.css", "xpui-lamp.js", "xpui-lamp-classic.js"]);
  writeFileSync(join(copies, "theme.css"), "body {}");
  assert.equal(verify(copies).status, 0);

  cpSync(join(out, "tokens/xpui-tokens.css"), join(copies, "xpui-tokens.css"));
  assert.equal(verify(copies).status, 1, "the tokens are not the lamp's");
  assert.equal(verify(copies, join(out, "tokens/manifest.json")).status, 0);
});

test("verify fails a missing file, unless the site says it took only some", () => {
  const some = join(work, "some");
  copyLamp(some, ["xpui-lamp.css"]);
  assert.equal(verify(some).status, 1);
  assert.match(verify(some).stdout, /missing {2}xpui-lamp\.js/);
  assert.equal(verify(some, "--partial").status, 0);

  const none = join(work, "none");
  mkdirSync(none);
  assert.equal(verify(none, "--partial").status, 1);
});

test("verify fails a changed file, and an xpui file that no manifest lists", () => {
  const changed = join(work, "changed");
  copyLamp(changed, ["xpui-lamp.css"]);
  writeFileSync(join(changed, "xpui-lamp.css"), readFileSync(join(changed, "xpui-lamp.css"), "utf8") + " ");
  assert.equal(verify(changed, "--partial").status, 1);
  assert.match(verify(changed, "--partial").stdout, /differs {2}xpui-lamp\.css/);

  const old = join(work, "old");
  copyLamp(old, ["xpui-lamp.css", "xpui-lamp.js", "xpui-lamp-classic.js"]);
  writeFileSync(join(old, "xpui-lamp-old.js"), "");
  assert.equal(verify(old).status, 1);
  assert.match(verify(old).stdout, /unknown {2}xpui-lamp-old\.js/);
});
