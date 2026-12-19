import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { readCss, splitOutside } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { render } from "../../core/index.ts";
import { asRoot, openHeld, startClock, type Held, type Part } from "./fake-page.ts";
import { createBite } from "./bite.ts";
import { demo } from "./demo.ts";
import { BACK, DONE, mount } from "./hold-to-burn.ts";
import { piece } from "./piece.ts";

beforeEach(startClock);
afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

interface Open extends Held {
  readonly copy: ReturnType<typeof mount>;
  readonly hold: Part;
  readonly skip: Part;
  readonly back: Part;
  /** What it has told the page. */
  readonly told: string[];
  state(): string | null;
  burns(): boolean;
}

/** A card of 314 by 190 with its button 16 from the edges. */
function open(values = {}, given: Parameters<typeof mount>[1] = {}): Open {
  const its = openHeld(render(piece, values, "html"), "hold-to-burn", (part) => {
    if (part.matches(".xpui-hold-to-burn__hold") || part.matches(".xpui-hold-to-burn__back")) return { left: 16, top: 126, width: 282, height: 48 };
    return { left: 0, top: 0, width: 314, height: 190 };
  });
  Object.assign(its.root, { getRootNode: () => its.own }); // where a browser keeps what has the focus
  const told: string[] = [];
  for (const what of [DONE, BACK]) its.root.addEventListener(what, () => void told.push(what));
  const copy = mount(asRoot(its.root), given);
  its.resize();
  return {
    ...its, copy, told, hold: its.part("hold"), skip: its.part("skip"), back: its.part("back"),
    state: () => its.root.getAttribute("data-xpui-state"),
    burns: () => its.part("stage").hasAttribute("data-xpui-burns"),
  };
}
/** Whole, and nothing left that still moves. */
function isWhole(its: Open, what: string): void {
  its.wait(6000);
  assert.deepEqual([its.state(), its.burns(), its.told.includes(DONE), its.page.waiting()], ["rest", false, false, 0], what);
}

test("a key that repeats deletes once, and neither its repeats nor its release put it back", () => {
  for (const key of ["Enter", " "]) {
    const its = open();
    its.hold.focus();
    its.key("keydown", key);
    for (let ms = 0; ms < 2400; ms += 30) {
      its.wait(30);
      its.key("keydown", key, { repeat: true });
    }
    its.key("keyup", key);
    its.wait(1000);
    assert.deepEqual([its.state(), its.told], ["gone", [DONE]], key);
    its.key("keydown", key);
    its.key("keyup", key);
    assert.deepEqual(its.told, [DONE, BACK], `${key}, pressed again`);
  }
});

test("let go halfway it heals, and one who holds to the end never sees the rest cut off", () => {
  const its = open();
  its.pointer("pointerdown", its.hold, 190, 150);
  its.wait(750);
  assert.deepEqual([its.state(), its.burns()], ["held", true]);
  its.pointer("pointerup", its.hold, 190, 150);
  assert.equal(its.state(), "stopped");
  isWhole(its, "let go");

  for (const [width, at] of [[256, 0], [314, 190], [560, 300]] as const) {
    const bite = createBite({ width, height: 126, below: 64, at, roughness: 1 });
    const corners = [[1, 1], [width - 1, 1], [1, 189], [width - 1, 189]] as const;
    const left = (share: number): number => corners.filter(([x, y]) => !bite.isGone(share, x, y)).length;
    assert.ok(left(0.5) > 0, `${width}, ${at}: half the time is not all of it`);
    assert.equal(left(0.98), 0, `${width}, ${at}: all of it is gone before the hold ends`);
  }
});

test("a hold time or a roughness that is no number gives the defaults: a short press deletes nothing, and the burn is drawn", () => {
  for (const holdMs of [Number.NaN, "1500ms" as never, Infinity, undefined as never]) {
    const its = open({}, { holdMs });
    its.pointer("pointerdown", its.hold, 190, 150);
    its.wait(50);
    its.pointer("pointerup", its.hold, 190, 150);
    assert.deepEqual([its.state() === "gone", its.told.includes(DONE)], [false, false], `${String(holdMs)}: a 50ms press`);
    isWhole(its, String(holdMs));
  }
  const its = open({}, { holdMs: Number.NaN });
  its.pointer("pointerdown", its.hold, 190, 150);
  its.wait(1000);
  assert.equal(its.state(), "held", "NaN is held for the default time, not deleted");
  its.wait(1000);
  assert.deepEqual([its.state(), its.told], ["gone", [DONE]], "and it is deleted after the default 1500ms");

  for (const roughness of [Number.NaN, "rough" as never]) {
    const rough = open({}, { roughness });
    rough.pointer("pointerdown", rough.hold, 190, 150);
    rough.wait(750);
    const paths = ["paper", "front", "char"].map((part) => rough.part(part).style.properties.get("clip-path") ?? "");
    assert.ok(paths.every((path) => path.length > 0 && !path.includes("NaN")), `${String(roughness)}: ${paths.map((path) => path.slice(0, 60)).join(" | ")}`);
  }
});

test("sliding off by more than 24px saves it, and a scroll shows no burn", () => {
  const its = open();
  its.pointer("pointerdown", its.hold, 190, 150);
  its.wait(600);
  its.pointer("pointermove", its.hold, 190, 194);
  its.wait(50);
  assert.equal(its.state(), "held", "20px");
  its.pointer("pointermove", its.hold, 190, 204);
  assert.equal(its.state(), "stopped", "30px");
  isWhole(its, "slid off");

  const finger = { pointerType: "touch" };
  its.pointer("pointerdown", its.hold, 190, 150, finger);
  its.wait(100);
  assert.equal(its.state(), "rest", "quiet for 120ms");
  its.pointer("pointermove", its.hold, 190, 130, finger);
  its.pointer("pointercancel", its.hold, 190, 130, finger);
  its.wait(300);
  assert.deepEqual([its.state(), its.burns()], ["rest", false]);
});

test("without holding it takes two presses, a double click is one, and the one after that stops it", () => {
  const its = open();
  its.click(its.skip);
  its.wait(100);
  its.click(its.skip);
  assert.equal(its.state(), "armed", "a double click");
  isWhole(its, "asked, and not answered");
  its.tell(its.hold); // a voice or a screen reader
  its.wait(1000);
  assert.equal(its.state(), "armed");
  its.tell(its.hold);
  its.wait(500);
  assert.deepEqual([its.state(), its.burns()], ["run", true]);
  its.click(its.skip);
  assert.equal(its.part("said").textContent, "Stopped, nothing deleted");
  isWhole(its, "stopped");
});

test("a new hold during Undo starts empty", () => {
  const its = open();
  its.pointer("pointerdown", its.hold, 190, 150);
  its.wait(1600);
  its.pointer("pointerup", its.back, 190, 150);
  its.pointer("pointerdown", its.back, 190, 150);
  its.pointer("pointerup", its.back, 190, 150);
  its.click(its.back);
  its.wait(32);
  its.pointer("pointerdown", its.hold, 80, 150);
  its.wait(300);
  assert.equal(its.state(), "held");
  its.pointer("pointerup", its.hold, 80, 150);
  its.wait(3000);
  assert.deepEqual([its.told, its.burns(), its.page.waiting()], [[DONE, BACK], false, 0]);
});

test("the finger that deleted it doesn't put it back, the next press does, and nothing burns by itself", async () => {
  await checkDemo(demo, () => {
    const its = open({ holdMs: 600 }); // the work after it has to be over while the check looks
    return { page: its.page, copy: its.copy, use: () => its.copy.burn(), look: () => [its.state(), its.part("said").textContent, its.state() === "run" && its.part("paper").style.properties.get("clip-path")?.length] };
  });
  const its = open();
  isWhole(its, "untouched");
  its.pointer("pointerdown", its.hold, 190, 150);
  its.wait(1600);
  its.pointer("pointerup", its.back, 190, 150);
  its.click(its.back);
  assert.deepEqual([its.state(), its.told], ["gone", [DONE]]);
  its.pointer("pointerdown", its.back, 190, 150);
  its.pointer("pointerup", its.back, 190, 150);
  its.click(its.back);
  assert.equal(its.told.at(-1), BACK);
  its.wait(3000);
  assert.deepEqual([its.state(), its.burns(), its.page.waiting()], ["rest", false, 0]);
});

test("the way back takes the button's place in one frame, and \"Deleted\" comes whole: nothing in that change is cut or waits", () => {
  const sheet = readCss(readFileSync(new URL("hold-to-burn.css", import.meta.url), "utf8")).declarations;
  // every rule for the hold, the way back or the word under them (their hover and focus have no part in the change)
  const isTheirs = (prelude: string): boolean =>
    splitOutside(prelude, /,/).some((one) => /(__hold|__back|__under > \*|__hold \.xpui-hold-to-burn__word(\[[^\]]*\])?)$/.test(one.trim().replace(/\s+/g, " ")));
  const said = sheet.filter(({ rule }) => isTheirs(rule.prelude));
  assert.ok(said.length > 8, `found ${said.length}`);
  const late = said.filter(({ property, value }) => property === "clip-path" ? !/^inset\(-4px\)$/.test(value) : /^transition/.test(property) && /clip-path|visibility|\d(ms|s)\b.*\d(ms|s)\b|-duration\)\s*$|delay/.test(value));
  assert.deepEqual(late.map(({ rule, property, value }) => `${rule.prelude.replace(/\s+/g, " ")} { ${property}: ${value} }`), []);
});

test("held, the button fills with one flat colour as far as the hold has come, and has no soft light", () => {
  const its = open();
  its.pointer("pointerdown", its.hold, 190, 150);
  its.wait(750);
  const share = Number(its.hold.style.properties.get("--xpui-hold-to-burn-share"));
  assert.ok(share > 0.35 && share < 0.65, `halfway: ${share}`);
  assert.equal(its.hold.querySelector(".xpui-light"), null);
  its.pointer("pointerup", its.hold, 190, 150);
  isWhole(its, "let go");
  assert.equal(its.hold.style.properties.get("--xpui-hold-to-burn-share"), "0", "healed, the fill is gone too");
  const css = readFileSync(new URL("hold-to-burn.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /gradient\(|xpui-light|blur\(|box-shadow/, "no soft colour anywhere in the piece");
});
