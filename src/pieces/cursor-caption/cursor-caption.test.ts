import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { mount } from "./cursor-caption.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { type Box, boxOf, CURSOR, chooseSide, covered, GEO, LEAD_MAX, meets, placeFor, type Side } from "./where.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const SCREEN = { width: 1000, height: 800 };
/** The plate is as wide as its word, which a page without layout can't say: every element here is 100 wide. */
const PLATE = 100 + 2 * 1.34;
const TOTAL = GEO.slice + 3 + PLATE;

const markup = (values: object = {}): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

/** The piece's sample on a page of 1000 x 800 that has no layout: the test says where the pointer is. */
function open(values: object = {}, { mouse = true, html = markup(values), page = fakePage() }: { mouse?: boolean; html?: string; page?: Page } = {}) {
  page.hasMouse(mouse);
  const { documentElement } = page.document as unknown as { documentElement: Item };
  Object.defineProperty(documentElement, "clientWidth", { value: SCREEN.width, configurable: true });
  documentElement.box = { left: 0, top: 0, ...SCREEN };
  (page.document as unknown as { elementFromPoint(): Item | null }).elementFromPoint = () => under;
  const [root] = page.read(html) as [Item];
  page.body.append(root);
  root.box = { left: 100, top: 100, width: 330, height: 102 };
  const [picture, play, grip, close] = [...root.querySelectorAll("[data-xpui-caption]")] as [Item, Item, Item, Item];
  let under: Item | null = picture;
  const windowListeners = page.window.listeners.length;
  const copy = mount(asRoot(root), values as never);
  const tag = (): Item | null => root.querySelector(".xpui-cursor-caption__tag");
  const plate = (): Item => tag()!.querySelector(".xpui-cursor-caption__plate")!;
  const word = (): string => tag()?.querySelector(".xpui-cursor-caption__word")?.textContent ?? "";
  const isOn = (): boolean => tag()?.matches(":popover-open") ?? false;
  const number = (text: string): number => Number(text.replace("px", ""));
  /** The tag as drawn: where it stands and how wide it is, from what the script wrote. */
  const drawn = () => {
    const at = tag()!.style as unknown as Record<string, string>;
    const [x, y] = at["transform"]!.match(/-?[\d.]+(?=px)/g)!.map(Number) as [number, number];
    const w = GEO.slice + number(at["--xpui-cursor-caption-gap"]!) + number((plate().style as unknown as Record<string, string>)["width"]!);
    return { x, y, w, h: GEO.tall, side: tag()!.getAttribute("data-xpui-side") as Side, gap: number(at["--xpui-cursor-caption-gap"]!) };
  };
  let clock = 1000;
  return {
    page, root, copy, picture, play, grip, close, tag, plate, word, isOn, drawn, windowListeners,
    settle: () => page.frames(90),
    /** The pointer comes onto a thing, or moves there. */
    over(on: Item, x: number, y: number, pointerType = "mouse"): void {
      under = on;
      page.pointer("pointerover", on, { clientX: x, clientY: y, buttons: 0, pointerType });
    },
    move(on: Item, x: number, y: number, ms = 16, pointerType = "mouse"): void {
      clock += ms;
      under = on;
      page.pointer("pointermove", on, { clientX: x, clientY: y, buttons: 0, pointerType, at: clock });
    },
  };
}
type Opened = ReturnType<typeof open>;

const covering = (it: Opened, x: number, y: number, size = CURSOR): boolean => meets(boxOf(it.drawn()), covered(x, y, size));
const inside = (r: { x: number; y: number; w: number; h: number }, box: Box): boolean =>
  r.x >= box.left + GEO.edge - 0.01 && r.x + r.w <= box.right - GEO.edge + 0.01 && r.y >= box.top + GEO.edge - 0.01 && r.y + r.h <= box.bottom - GEO.edge + 0.01;
const screen: Box = { left: 0, top: 0, right: SCREEN.width, bottom: SCREEN.height };

/** The listeners of the piece on its root: the runtime has two of its own there, for the focus ring. */
const onWindow = (it: Opened): number => it.page.window.listeners.filter(({ type }) => /^(?:pointerup|pointercancel|keydown|scroll|resize)$/.test(type)).length;
const pointers = (it: Opened): number => it.root.listeners.filter(({ type }) => /^pointer(?:over|move|leave)$/.test(type)).length;

test("it works only where the main pointer is a mouse: a phone gets no listener and no element, and a mouse plugged in later gets both", () => {
  const phone = open({}, { mouse: false });
  assert.deepEqual([pointers(phone), onWindow(phone), phone.tag(), phone.page.waiting()], [0, 0, null, 0]);
  phone.over(phone.picture, 120, 140);
  phone.page.pointer("pointerdown", phone.picture, { pointerType: "touch" });
  phone.settle();
  assert.deepEqual([phone.tag(), phone.page.waiting()], [null, 0], "taps do nothing");

  phone.page.hasMouse(true);
  assert.ok(pointers(phone) === 3 && onWindow(phone) === 5);
  phone.over(phone.picture, 120, 140);
  assert.ok(phone.isOn());
  phone.page.hasMouse(false);
  assert.deepEqual([phone.isOn(), pointers(phone), onWindow(phone)], [false, 0, 0], "the mouse is unplugged");
});

test("a finger takes the tag away at once, and a pen gets none", () => {
  const it = open();
  it.over(it.picture, 120, 140);
  assert.ok(it.isOn());
  it.page.pointer("pointerdown", it.picture, { pointerType: "touch" });
  assert.ok(!it.isOn());
  it.over(it.picture, 120, 140, "pen");
  it.move(it.picture, 130, 140, 16, "pen");
  assert.ok(!it.isOn());
  it.over(it.picture, 120, 140);
  assert.ok(!it.isOn(), "the mouse that comes over it by itself brings none: the next move does");
  it.move(it.picture, 124, 140);
  assert.ok(it.isOn(), "the mouse brings it back, also over the thing the finger was on");
});

test("the tag is hidden from assistive technology, in the top layer, and nothing in it can be reached", () => {
  const it = open();
  it.over(it.picture, 120, 140);
  const tag = it.tag()!;
  assert.deepEqual([tag.getAttribute("aria-hidden"), tag.getAttribute("popover"), it.word(), tag.tabIndex < 0], ["true", "manual", "View", true]);
  assert.ok(!tag.querySelectorAll("[tabindex], button, a, input").length);
  const rest = it.root.querySelector(".xpui-cursor-caption__rest")!;
  assert.equal(rest.getAttribute("aria-hidden"), "true", "so is the one at rest");
  assert.deepEqual(["Picture", "Play", "Drag handle", "Close"], [it.picture, it.play, it.grip, it.close].map((one) => one.getAttribute("aria-label")), "the page names each thing itself");
  assert.doesNotMatch(readFileSync(new URL("cursor-caption.css", import.meta.url), "utf8"), /\.xpui-cursor-caption__tag\s*\{[^}]*display:/, "a `display` here would show the tag while it is closed");
});

test("it comes beside the pointer, level with the arrow, and is never wider than its first frame needs", () => {
  const it = open();
  it.over(it.picture, 300, 300);
  assert.deepEqual([it.isOn(), it.drawn().side, it.drawn().x, it.drawn().y], [true, "right", 320, 302]);
  const first = parseFloat((it.plate().style as unknown as Record<string, string>)["width"]!);
  assert.ok(first >= GEO.least, `its first frame is a plate already, not a sliver (${first})`);
  it.settle();
  assert.ok(Math.abs(it.drawn().w - TOTAL) < 0.01, "and it grows to its word");
  assert.equal(it.page.waiting(), 0, "and then nothing runs");
});

test("moving towards the tag it keeps ahead by speed x 32 ms, at most 48 px, and runs back when the pointer slows", () => {
  const it = open();
  it.over(it.picture, 100, 300);
  it.settle();
  let x = 100;
  const ahead = (): number => it.drawn().x - (x + GEO.nearRight);
  for (let i = 0; i < 12; i++) {
    x += 48; // 3000 px/s
    it.move(it.picture, x, 300);
    it.page.frames(1);
    assert.ok(ahead() >= 0 && ahead() <= LEAD_MAX + 0.01, `never behind and never more than 48 ahead (${ahead()})`);
    assert.ok(!covering(it, x, 300));
  }
  assert.ok(ahead() > 40, `it keeps well ahead (${ahead()})`);
  x += 8; // 500 px/s: a lead of 16
  for (let i = 0; i < 12; i++) {
    x += 8;
    it.move(it.picture, x, 300);
    it.page.frames(1);
  }
  assert.ok(ahead() < 30, `slower, less ahead (${ahead()})`);
  it.settle();
  assert.equal(ahead(), 0, "at rest it is exactly where the pointer says");
  assert.equal(it.page.waiting(), 0);
  // moving away from the tag leads nothing
  for (let i = 0; i < 6; i++) {
    x -= 40;
    it.move(it.picture, x, 300);
    it.page.frames(1);
    assert.equal(ahead(), 0);
  }
});

test("at the right edge it stands on the pointer's left and never leaves the screen; with room again it turns back through a shut plate", () => {
  const it = open();
  it.over(it.picture, 990, 400);
  it.settle();
  const left = it.drawn();
  assert.deepEqual([left.side, inside(left, screen), left.x + left.w <= 990 - GEO.nearLeft + 0.01, covering(it, 990, 400)], ["left", true, true, false]);
  assert.equal(it.tag()!.getAttribute("data-xpui-side"), "left");

  // inward: on the right it would fit, but only with 24 px to spare before it turns back
  const room = SCREEN.width - GEO.edge - GEO.nearRight - TOTAL;
  it.move(it.picture, room - 10, 400);
  it.settle();
  assert.equal(it.drawn().side, "left", "no turning back for a little room");
  const seen = new Set<string>();
  for (let x = room - 10; x > 500; x -= 20) {
    it.move(it.picture, x, 400);
    it.page.frames(1);
    const d = it.drawn();
    seen.add(d.side);
    assert.ok(inside(d, screen) && !covering(it, x, 400), `frame at ${x}`);
  }
  it.settle();
  assert.deepEqual([it.drawn().side, Math.abs(it.drawn().w - TOTAL) < 0.01], ["right", true]);
  assert.ok(seen.has("right"));
});

test("no frame of a fast sweep round the whole screen is outside it or over the pointer", () => {
  const it = open();
  it.over(it.picture, 500, 400);
  const path: [number, number][] = [[999, 410], [999, 2], [2, 2], [2, 799], [999, 799], [500, 400]];
  let [x, y] = [500, 400];
  let frames = 0;
  for (const [tx, ty] of path) {
    for (let step = 0; step < 24; step++) {
      x += (tx - x) / (24 - step);
      y += (ty - y) / (24 - step);
      it.move(it.picture, x, y);
      it.page.frames(1);
      if (!it.isOn()) continue;
      frames++;
      const d = it.drawn();
      assert.ok(inside(d, screen), `inside at ${Math.round(x)},${Math.round(y)}: ${JSON.stringify(d)}`);
      assert.ok(!covering(it, x, y), `clear of the pointer at ${Math.round(x)},${Math.round(y)}`);
    }
  }
  assert.ok(frames > 100);
});

test("over every position of the screen, for words of three lengths, both sides, with the lead at 0 and at its most, and with the cursor made larger, it is inside and clear", () => {
  let checks = 0;
  for (const size of [CURSOR, 48, 64, 128])
    for (const total of [GEO.slice + 3 + GEO.least, TOTAL, 330])
      for (const px of [...Array.from({ length: 250 }, (_, i) => i * 4), 999, 999.5])
        for (let py = 0; py < SCREEN.height; py += 8)
          for (const from of ["right", "left"] as const) {
            const side = chooseSide(px, total, from, screen, size);
            if (side === "none") continue;
            for (const lead of [0, LEAD_MAX]) {
              const r = placeFor(px, py, total, side, lead, screen, size);
              checks++;
              assert.ok(inside(r, screen), `inside: ${JSON.stringify({ px, py, size, side, lead, r })}`);
              assert.ok(!meets(boxOf(r), covered(px, py, size)), `clear: ${JSON.stringify({ px, py, size, side, lead, r })}`);
            }
          }
  assert.ok(checks > 400_000, `${checks} checks`);
});

test("a cursor made larger pushes the tag out by the same share, and the box of the page it keeps inside by the same rule", () => {
  for (const size of [48, 64]) {
    const it = open({ cursorSize: size });
    it.over(it.picture, 300, 300);
    it.settle();
    assert.equal(it.drawn().x, 300 + (GEO.nearRight * size) / CURSOR, `at ${size}`);
    assert.ok(!covering(it, 300, 300, size));
    it.move(it.picture, 990, 300);
    it.settle();
    const d = it.drawn();
    assert.deepEqual([d.side, inside(d, screen), d.x + d.w <= 990 - (GEO.nearLeft * size) / CURSOR + 0.01], ["left", true, true]);
  }
  const rubbish = open({ cursorSize: Number.NaN });
  rubbish.over(rubbish.picture, 300, 300);
  assert.equal(rubbish.drawn().x, 320, "a size that is no number counts as the usual one");
});

test("at the top and the bottom it only slides, to stay 8 px inside", () => {
  const it = open();
  it.over(it.picture, 300, 1);
  it.settle();
  assert.equal(it.drawn().y, GEO.edge);
  it.move(it.picture, 300, 799);
  it.settle();
  assert.equal(it.drawn().y, SCREEN.height - GEO.edge - GEO.tall);
});

test("kept inside its box it never shows outside it", () => {
  const it = open({ keep: "root" });
  const box = { left: 100, top: 100, right: 430, bottom: 202 };
  it.over(it.picture, 420, 150);
  it.settle();
  const d = it.drawn();
  assert.deepEqual([d.side, inside(d, box)], ["left", true]);
  it.move(it.picture, 120, 190);
  it.settle();
  assert.deepEqual([it.drawn().side, inside(it.drawn(), box)], ["right", true]);
});

test("where neither side has room there is no tag, rather than one over the pointer, and it comes once there is room", () => {
  const it = open({ keep: "root" });
  it.root.box = { left: 100, top: 100, width: 80, height: 102 }; // narrower than the tag
  it.over(it.picture, 130, 150);
  it.settle();
  assert.deepEqual([it.isOn(), it.page.waiting()], [false, 0]);
  it.root.box = { left: 100, top: 100, width: 330, height: 102 };
  it.move(it.picture, 135, 150);
  assert.ok(it.isOn(), "it comes once there is room");
  assert.ok(inside(it.drawn(), { left: 100, top: 100, right: 430, bottom: 202 }));
});

test("on, then no room, then room again on the same thing: the tag comes back without another pointer coming over it", () => {
  const it = open({ keep: "root" });
  it.root.box = { left: 100, top: 100, width: 200, height: 102 };
  it.over(it.picture, 120, 150);
  assert.ok(it.isOn(), "room on the right");
  it.move(it.picture, 200, 150);
  it.settle();
  assert.ok(!it.isOn(), "no room on either side");
  it.move(it.picture, 125, 150);
  assert.ok(it.isOn(), "and room again");
  it.settle();
  assert.deepEqual([it.drawn().side, inside(it.drawn(), { left: 100, top: 100, right: 300, bottom: 202 })], ["right", true]);

  // a word that is long for a narrow window, with the screen as the box
  const narrow = open();
  Object.defineProperty((narrow.page.document as unknown as { documentElement: Item }).documentElement, "clientWidth", { value: 250, configurable: true });
  narrow.over(narrow.picture, 60, 300);
  assert.ok(narrow.isOn());
  for (const [x, on] of [[120, false], [70, true], [125, false], [60, true]] as const) {
    narrow.move(narrow.picture, x, 300);
    narrow.settle();
    assert.equal(narrow.isOn(), on, `at ${x}`);
  }
  assert.equal(narrow.page.waiting(), 0);
});

test("a word that is stale because its thing was taken away, or switched off by something around it, goes with the next move", () => {
  const taken = open();
  taken.over(taken.play, 300, 300);
  taken.settle();
  taken.play.remove();
  taken.move(taken.root, 304, 300);
  mock.timers.tick(80);
  taken.settle();
  assert.ok(!taken.isOn(), "removed");

  const off = open();
  off.over(off.play, 300, 300);
  off.settle();
  off.root.setAttribute("aria-disabled", "true");
  off.move(off.play, 304, 300);
  mock.timers.tick(80);
  off.settle();
  assert.ok(!off.isOn(), "switched off through an ancestor");
});

test("any key but a modifier takes it away, and it comes back with the next move of the pointer", () => {
  const it = open();
  it.over(it.picture, 300, 300);
  it.settle();
  assert.ok(it.isOn());
  it.page.press("Shift");
  it.page.press("Control");
  it.settle();
  assert.ok(it.isOn(), "a modifier alone is not a key");
  it.page.press("Tab");
  it.settle();
  assert.ok(!it.isOn(), "gone");
  assert.equal(it.page.waiting(), 0);
  it.over(it.picture, 300, 300); // something moved under a pointer that is still: not a reason
  assert.ok(!it.isOn());
  it.move(it.picture, 304, 300);
  assert.ok(it.isOn());
});

test("nothing comes on keyboard focus", () => {
  const it = open();
  const link = it.page.read(`<a href="#" data-xpui-caption="Open">Open</a>`)[0]!;
  it.root.append(link);
  link.focus();
  it.page.press("Tab");
  link.focus();
  it.settle();
  assert.deepEqual([it.isOn(), it.tag(), it.page.waiting()], [false, null, 0]);
});

test("the nearest word wins, `none` takes a part out, and a disabled control gets none", () => {
  const html = `<div class="xpui-cursor-caption" data-xpui="cursor-caption"><div data-xpui-caption="View" id="card"><button data-xpui-caption="Play" id="play">Play</button><span data-xpui-caption="none" id="out"><b id="in"></b></span><button disabled data-xpui-caption="Send" id="send">Send</button><button data-xpui-caption="" id="empty"></button><p id="plain"></p></div></div>`;
  const it = open({}, { html });
  const find = (id: string): Item => it.root.querySelector(`#${id}`)!;
  it.over(find("play"), 300, 300);
  assert.equal(it.word(), "Play");
  it.over(find("plain"), 300, 300);
  it.settle();
  assert.equal(it.word(), "View", "a part with nothing says what its card says");
  for (const id of ["out", "in", "send", "empty"]) {
    it.over(find(id), 300, 300);
    it.page.frames(1);
    mock.timers.tick(80);
    it.settle();
    assert.ok(!it.isOn(), `${id}: no tag`);
    it.over(find("plain"), 300, 300);
  }
});

test("the word is read again when the page changes it, as a press does with Play and Pause: the old one goes in 90 ms, then the plate turns to the new one", () => {
  const html = `<div class="xpui-cursor-caption"><button data-xpui-caption="Play" id="play">Play</button></div>`;
  const it = open({}, { html });
  const play = it.root.querySelector("#play")!;
  it.over(play, 300, 300);
  it.settle();
  const word = it.tag()!.querySelector(".xpui-cursor-caption__word")!;
  play.setAttribute("data-xpui-caption", "Pause");
  assert.deepEqual([word.textContent, word.hasAttribute("data-xpui-out")], ["Play", true], "the old word goes first");
  mock.timers.tick(89);
  assert.equal(word.textContent, "Play");
  mock.timers.tick(1);
  assert.deepEqual([word.textContent, word.hasAttribute("data-xpui-out")], ["Pause", false]);
  it.settle();
  assert.equal(it.page.waiting(), 0);
  play.setAttribute("aria-disabled", "true");
  mock.timers.tick(80);
  it.settle();
  assert.ok(!it.isOn(), "and a control that is switched off loses its tag");
});

test("held down the cut closes and the slice lies over the plate's edge; let go, it opens, and the press is never waited for", () => {
  const it = open();
  it.over(it.picture, 300, 300);
  it.settle();
  assert.equal(it.drawn().gap, 3);
  it.page.pointer("pointerdown", it.picture, { clientX: 300, clientY: 300 });
  it.settle();
  assert.equal(it.drawn().gap, -1.34);
  it.page.pointer("pointerup", it.picture, { clientX: 300, clientY: 300, buttons: 0 });
  it.page.frames(1); // the label is read one frame after the release
  it.settle();
  assert.equal(it.drawn().gap, 3);
  it.page.pointer("pointerdown", it.picture, { button: 2 });
  it.settle();
  assert.equal(it.drawn().gap, 3, "only the main button");
});

test("it goes after 80 ms of grace, so that crossing the gap between two buttons doesn't close it, and then shuts into its slice", () => {
  const it = open();
  it.over(it.play, 300, 300);
  it.settle();
  it.over(it.root, 300, 300);
  mock.timers.tick(79);
  it.page.frames(8);
  assert.ok(it.isOn() && it.drawn().w > TOTAL - 1, "still there");
  it.over(it.grip, 300, 300);
  mock.timers.tick(100);
  it.settle();
  assert.equal(it.word(), "Drag");
  assert.ok(it.isOn());
  it.over(it.root, 300, 300);
  mock.timers.tick(80);
  it.page.frames(3);
  assert.ok(it.drawn().w < TOTAL, "closing");
  for (let i = 0; i < 40 && it.isOn(); i++) {
    it.page.frames(1);
    if (it.isOn()) assert.ok(it.drawn().w - GEO.slice - it.drawn().gap >= GEO.least - 2, "the slice never hangs there alone: slice and plate go together");
  }
  it.settle();
  assert.deepEqual([it.isOn(), it.page.waiting()], [false, 0]);
});

test("leaving the box takes it away", () => {
  const it = open();
  it.over(it.picture, 300, 300);
  it.settle();
  it.page.pointer("pointerleave", it.root, { buttons: 0 });
  it.settle();
  assert.ok(!it.isOn());
});

test("with less movement it is whole in its first frame, and the word still changes", () => {
  const it = open();
  it.page.prefersReduced(true);
  it.over(it.picture, 300, 300);
  assert.ok(Math.abs(it.drawn().w - TOTAL) < 0.01, `whole at once (${it.drawn().w})`);
  it.over(it.play, 300, 300);
  assert.equal(it.word(), "Play");
  it.page.pointer("pointerdown", it.play, {});
  assert.equal(it.drawn().gap, -1.34, "the cut still closes");
  it.move(it.play, 400, 300);
  it.move(it.play, 450, 300);
  it.page.frames(1);
  assert.ok(it.drawn().x >= 470 - 0.01, "the lead stays: it is a place, not a travel");
});

test("a pointer that is still costs nothing: no frame is asked for", () => {
  const it = open();
  it.over(it.picture, 300, 300);
  it.move(it.picture, 310, 300);
  it.move(it.picture, 330, 300);
  it.page.frames(40);
  assert.equal(it.page.waiting(), 0);
  for (let i = 0; i < 20; i++) it.page.frames(1);
  assert.equal(it.page.waiting(), 0);
});

test("a thing inside another root belongs to that root's tag, and only one tag comes", () => {
  const page = fakePage();
  const inner = open({}, { page });
  const outer = page.read(`<div data-xpui="cursor-caption" class="xpui-cursor-caption" data-xpui-caption="Outer"></div>`)[0]!;
  page.body.append(outer);
  const around = mount(asRoot(page.body));
  outer.append(inner.root);
  inner.over(inner.picture, 300, 300);
  const tags = [...page.document.querySelectorAll(".xpui-cursor-caption__tag")].filter((tag) => tag.matches(":popover-open"));
  assert.deepEqual(tags.map((tag) => tag.parentNode === inner.root), [true]);
  around.destroy();
});

test("destroy leaves nothing: no tag, no listener, no attribute, no frame, no timer", () => {
  const it = open();
  const before = it.windowListeners;
  it.over(it.picture, 300, 300);
  it.page.pointer("pointerdown", it.picture, {});
  it.move(it.picture, 340, 300);
  it.over(it.root, 300, 300); // a leaving timer is running
  assert.ok(it.root.hasAttribute("data-xpui-live"));
  it.copy.destroy();
  assert.deepEqual([it.tag(), it.root.listeners.length, it.page.window.listeners.length - before], [null, 0, 0]);
  assert.deepEqual([...it.root.given.keys()].sort(), ["class", "data-xpui"], "its marks are gone");
  mock.timers.tick(5000);
  it.page.frames(20);
  assert.equal(it.page.waiting(), 0);
  it.over(it.picture, 300, 300);
  assert.equal(it.tag(), null, "nothing hears the pointer any more");
  const again = mount(asRoot(it.root));
  it.over(it.picture, 300, 300);
  assert.ok(it.isOn(), "and it can be mounted again");
  again.destroy();
});

test("the tag at rest in the sample goes while a real pointer is in the box, and comes back when it has left", () => {
  const it = open();
  assert.ok(!it.root.hasAttribute("data-xpui-live"));
  it.over(it.picture, 300, 300);
  assert.ok(it.root.hasAttribute("data-xpui-live"));
  it.page.pointer("pointerleave", it.root, { buttons: 0 });
  it.settle();
  assert.ok(!it.root.hasAttribute("data-xpui-live"));
  const phone = open({}, { mouse: false });
  phone.over(phone.picture, 300, 300);
  assert.ok(!phone.root.hasAttribute("data-xpui-live"), "on a phone it stays");
});

test("the demo", async () => {
  await checkDemo(demo, () => {
    const it = open();
    return { page: it.page, copy: it.copy, look: () => [it.isOn(), it.root.given.size], use: () => it.over(it.picture, 300, 300) };
  });
});
