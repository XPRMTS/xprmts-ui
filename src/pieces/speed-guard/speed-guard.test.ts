import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { asRoot } from "../../../test/support/page.ts";
import { speedPage, type Device } from "../../../test/support/speed-clock.ts";
import { render } from "../../core/index.ts";
import { LEVELS, watchSpeed } from "../../behaviours/speed.ts";
import { mount } from "./speed-guard.ts";
import { NAMES, NEW_PICTURES } from "./markup.ts";
import { piece } from "./piece.ts";

const html = render(piece, {}, "html");
const css = readFileSync(new URL("./speed-guard.css", import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "");

/** The readout on a page with a clock: the list, its four rows, and the script that marks one. */
function readout(device: Device = {}, attributes: Record<string, string> = {}) {
  const s = speedPage(device);
  const root = s.add(attributes);
  const rows = LEVELS.map((level) => s.add({ "data-xpui-level": level }, root));
  Object.assign(root, { querySelectorAll: () => rows });
  const copy = mount(asRoot(root));
  const current = (): string[] => rows.filter((row) => row.getAttribute("aria-current") === "true").map((row) => row.getAttribute("data-xpui-level")!);
  return { ...s, root, rows, copy, current };
}

test("the markup: one list named Speed, four rows from the fullest, each with its name and one second of twelve frames", () => {
  assert.match(html, /<ol class="xpui-speed-guard" data-xpui="speed-guard" aria-label="Speed">/);
  const rows = [...html.matchAll(/<li class="xpui-speed-guard__level" data-xpui-level="(\w+)"><span class="xpui-speed-guard__name">(\w+)<\/span><span class="xpui-speed-guard__second" aria-hidden="true">(.*?)<\/span><span class="xpui-speed-guard__rate">([^<]+)<\/span><\/li>/g)];
  assert.deepEqual(rows.map(([, level, name]) => [level, name]), [["full", "Full"], ["light", "Light"], ["lean", "Lean"], ["still", "Still"]]);
  assert.deepEqual(rows.map(([, , , strip]) => strip!.match(/xpui-speed-guard__frame/g)!.length), [12, 12, 12, 12]);
  assert.deepEqual(rows.map(([, , , strip]) => strip!.match(/data-xpui-new/g)!.length), [12, 8, 6, 1], "the new pictures in one second");
  assert.deepEqual(rows.map(row => row[4]), ["12 fps", "8 fps", "6 fps", "Held"]);
  assert.deepEqual(Object.values(NEW_PICTURES), [12, 8, 6, 1]);
  assert.deepEqual(Object.values(NAMES), ["Full", "Light", "Lean", "Still"]);
  assert.doesNotMatch(html, /aria-current|style=/, "no row is marked until the script has asked");
});

test("a new picture is spread through the second: the first frame is always new, and a held one follows each new one", () => {
  const strips = [...html.matchAll(/aria-hidden="true">((?:<span class="xpui-speed-guard__frame"(?: data-xpui-new)?><\/span>){12})</g)].map(([, strip]) => [...strip!.matchAll(/<span class="xpui-speed-guard__frame"( data-xpui-new)?>/g)].map(([, fresh]) => fresh !== undefined));
  assert.equal(strips.length, 4);
  for (const frames of strips) assert.equal(frames[0], true);
  assert.deepEqual(strips[1]!.map(Number).join(""), "110110110110", "film on threes of twelve: eight pictures, two then a held one");
  assert.deepEqual(strips[2]!.map(Number).join(""), "101010101010", "film on fours");
  assert.deepEqual(strips[3]!.map(Number).join(""), "100000000000", "one held frame");
});

test("it marks the level this browser runs, and one row only", () => {
  assert.deepEqual(readout().current(), ["full"]);
  assert.deepEqual(readout({ coarse: true }).current(), ["light"]);
  assert.deepEqual(readout({ coarse: true, cores: 4 }).current(), ["lean"]);
  assert.deepEqual(readout().copy.level(), { level: "full", why: "start" });
});

test("less motion, Save-Data and a pin all say still or their level, live, and the mark follows", () => {
  const it = readout();
  it.reduceMotion(true);
  assert.deepEqual([it.current(), it.copy.level()], [["still"], { level: "still", why: "motion" }]);
  it.reduceMotion(false);
  assert.deepEqual(it.current(), ["full"]);
  it.connection.saveData = true;
  it.connection.dispatchEvent(new Event("change"));
  assert.deepEqual([it.current(), it.copy.level().why], [["still"], "data"]);
  it.connection.saveData = false;
  it.connection.dispatchEvent(new Event("change"));
  it.html.setAttribute("data-xpui-speed", "lean");
  assert.deepEqual([it.current(), it.copy.level().why], [["lean"], "pinned"]);
  it.html.setAttribute("data-xpui-speed", "auto");
  assert.deepEqual(it.current(), ["full"]);
});

test("it follows another piece that has been told its frames are slow, and it times nothing itself", () => {
  const it = readout();
  assert.deepEqual([it.clock.counts.frames, it.clock.counts.timers], [0, 0]);
  const life = new AbortController();
  const other = watchSpeed(asRoot(it.add()), life.signal);
  other.run();
  it.clock.play(1500, { work: 30 });
  assert.deepEqual([other.level, it.current()], ["light", ["light"]]);
  life.abort();
  assert.equal(it.copy.level().level, "light", "the page's level is the page's, whoever asked");
  assert.deepEqual(it.clock.waiting(), { frames: 0, timers: 0, channels: 0 });
});

test("at rest it asks for no frame and sets no timer, however long it stands, and destroy leaves no listener", () => {
  const it = readout();
  it.clock.play(300000, { work: 3 });
  assert.deepEqual([it.clock.counts.frames, it.clock.counts.timers, it.clock.counts.messages, it.listening()], [0, 0, 0, 0]);
  it.copy.destroy();
  it.reduceMotion(true);
  assert.deepEqual(it.current(), ["full"], "a destroyed readout hears nothing");
});

test("the stylesheet: a stage 188px high, a plain colour change and nothing else that moves, the accent only on the marked row's new frames", () => {
  assert.match(css, /\.xpui-speed-guard \{[^}]*height: 188px;[^}]*grid-template-rows: repeat\(4, 1fr\);/);
  assert.doesNotMatch(css, /@keyframes|animation|transform|prefers-reduced-motion/);
  assert.deepEqual([...css.matchAll(/transition:\s*([^;]+);/g)].flatMap(([, value]) => value!.match(/var\(--xpui-time-[\w-]+\)/g)), ["var(--xpui-time-tint)", "var(--xpui-time-tint)", "var(--xpui-time-tint)"]);
  assert.match(css, /\[aria-current="true"\] \.xpui-speed-guard__frame\[data-xpui-new\] \{\s*background: var\(--xpui-accent\);/);
  assert.equal(css.match(/var\(--xpui-accent\)/g)!.length, 1, "the one field of colour");
  assert.match(css, /@media \(forced-colors: active\)[^]*GrayText[^]*Highlight[^]*CanvasText/);
});

test("the definition: no parameter of its own, only the look's", () => {
  assert.deepEqual(piece.params.map(({ id }) => id), ["look", "accent", "display"]);
});
