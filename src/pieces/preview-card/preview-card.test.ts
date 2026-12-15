import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage } from "../../../test/support/panels.ts";
import { attributes, normalizeValues, rootAttributes } from "../../core/index.ts";
import { demo, demoFor } from "./demo.ts";
import { piece } from "./piece.ts";
import { mount } from "./preview-card.ts";
import { lineOf, pictureOf, pointsOf, seenOf, type Room } from "./way.ts";

const flat = pointsOf("0 .5, 1 .5");
const hill = pointsOf("0 1, .5 0, 1 1");
const steps = pointsOf("0 .8, .5 .8, .5 .2, 1 .2");

test("points are read as they are written, and what is no number is left out", () => {
  assert.deepEqual(pointsOf("0 .9, .5 .2,1 1"), [[0, 0.9], [0.5, 0.2], [1, 1]]);
  assert.deepEqual(pointsOf("0 1, x y, 1 1").length, 2);
});

test("every share of the window belongs to one page, however many lie on each other", () => {
  assert.deepEqual(seenOf([{ page: 2, from: "right", cover: 0 }]), [{ page: 2, start: 0, end: 1 }]);
  assert.deepEqual(seenOf([{ page: 0, from: "right", cover: 1 }, { page: 1, from: "right", cover: 0.25 }]), [{ page: 0, start: 0, end: 0.75 }, { page: 1, start: 0.75, end: 1 }]);
  assert.deepEqual(seenOf([{ page: 0, from: "right", cover: 1 }, { page: 1, from: "right", cover: 1 }]), [{ page: 1, start: 0, end: 1 }]);
  for (const a of [0, 0.2, 0.7, 1]) for (const b of [0, 0.4, 0.9, 1]) for (const one of ["left", "right"] as const) for (const two of ["left", "right"] as const) {
    const seen = seenOf([{ page: 0, from: "right", cover: 1 }, { page: 1, from: one, cover: a }, { page: 2, from: two, cover: b }]);
    assert.equal(seen[0]!.start, 0);
    assert.equal(seen.at(-1)!.end, 1);
    seen.slice(1).forEach(({ start }, i) => assert.equal(start, seen[i]!.end));
    const last = seen.find(({ page }) => page === 2);
    assert.ok(Math.abs((last ? last.end - last.start : 0) - b) < 1e-9, "the last one shows as much as it has come in");
  }
});

test("the line is one line: at a cut it goes along the edge to where the next page has it", () => {
  const line = lineOf([flat, hill], [{ page: 0, start: 0, end: 0.75 }, { page: 1, start: 0.75, end: 1 }]);
  assert.deepEqual(line, [[0, 0.5], [0.75, 0.5], [0.75, 0.5], [1, 1]]);
  const stepped = lineOf([steps], [{ page: 0, start: 0.5, end: 1 }]);
  assert.deepEqual(stepped, [[0.5, 0.2], [1, 0.2]]);
  assert.deepEqual(lineOf([steps], [{ page: 0, start: 0, end: 1 }]), steps);
});

const room: Room = { line: 30, thick: 3, joint: 6, up: true, width: 312, height: 188, corner: 12, snap: Math.round };
const at = (open: number, over: Partial<Room> = {}) => pictureOf({ open, x: 100, word: 40, left: 0 }, { ...room, ...over });

test("closed, the shape is the line under the word; open, the line is where the page has it", () => {
  for (const up of [true, false]) {
    const joint = up ? 6 : 41;
    assert.deepEqual(at(0, { up, joint }).place([0, 0.2]), [100, 31.5]);
    assert.deepEqual(at(0, { up, joint }).place([1, 0.9]), [140, 31.5]);
    assert.deepEqual(at(1, { up, joint }).place([0, 0.5]), [0, (up ? 6 - 188 : 41) + 94 + 1.5]);
    assert.equal(at(1, { up, joint }).far, up ? 6 - 188 : 41 + 188);
  }
});

test("the line never leaves the shape on its way", () => {
  for (const up of [true, false]) for (let open = 0; open <= 1; open += 0.01) {
    const { place, far } = at(open, { up, joint: up ? 6 : 41 });
    for (const [x, y] of hill) {
      const line = place([x, y])[1];
      assert.ok(up ? line >= far && line <= 33 : line <= far + 1.5 && line >= 30, `${up} ${open}: ${line} and ${far}`);
    }
  }
});

mock.timers.enable({ apis: ["setTimeout"] });

function open(stands = false) {
  const page = fakePage();
  const values = normalizeValues(piece, { stands });
  const root = page.read(piece.markup(attributes(rootAttributes(piece, values)), values).toString())[0]!;
  page.body.append(root);
  const part = (name: string) => root.querySelector(`.xpui-preview-card__${name}`)!;
  const [track, sheet] = [part("track"), part("sheet")];
  const links = root.querySelectorAll("a");
  root.box = { left: 300, top: 400, width: 380, height: 44 };
  part("rail").box = { left: 300, top: 405, width: 380, height: 40 };
  track.box = { left: 300, top: 200, width: 312, height: 188 };
  links.forEach((link, i) => (link.box = { left: 330 + 110 * i, top: 405, width: 50, height: 30 }));
  const followed: number[] = [];
  asRoot(page.body).addEventListener("click", (event) => {
    const i = links.findIndex((link) => event.composedPath().some((at) => (at as unknown) === link));
    if (i >= 0 && !event.defaultPrevented) followed.push(i);
  });
  const copy = mount(asRoot(root));
  const leaves = root.querySelectorAll(".xpui-preview-card__leaf");
  const seen = () => leaves.flatMap((leaf, i) => ((leaf.style as unknown as CSSStyleDeclaration).visibility === "visible" ? [i] : []));
  const enter = (i: number) => page.pointer("pointerenter", links[i]!, { buttons: 0 });
  const leave = (i: number) => page.pointer("pointerleave", links[i]!, { buttons: 0 });
  const line = () => sheet.querySelector(".xpui-preview-card__line")!.getAttribute("d");
  return { page, root, track, sheet, links, copy, followed, seen, enter, leave, line, look: () => [track.hasAttribute("data-xpui-open"), seen(), line() ?? "", links.map((link) => link.hasAttribute("data-xpui-current"))] };
}
const isOpen = ({ track }: ReturnType<typeof open>) => track.matches(":popover-open");

test("one opening for all links: the next page comes over the last one, and goes back where it came from", () => {
  const one = open();
  let openings = 0;
  asRoot(one.track).addEventListener("beforetoggle", () => openings++);
  one.enter(0);
  one.page.frames(3);
  assert.equal(isOpen(one), false, "the colour runs through the line first");
  one.page.frames(90);
  assert.deepEqual([isOpen(one), one.seen()], [true, [0]]);
  one.leave(0);
  one.enter(1);
  one.page.frames(6);
  assert.deepEqual(one.seen(), [0, 1]);
  one.leave(1);
  one.enter(0);
  one.page.frames(90);
  assert.deepEqual([one.seen(), openings, one.page.waiting()], [[0], 1, 0]);
  one.leave(0);
  one.page.pointer("pointerenter", one.sheet, { buttons: 0 });
  mock.timers.tick(1000);
  one.page.frames(90);
  assert.ok(isOpen(one), "the page can be read");
  one.page.pointer("pointerleave", one.sheet, { buttons: 0 });
  mock.timers.tick(200);
  one.page.frames(120);
  assert.deepEqual([isOpen(one), one.line(), one.page.waiting(), one.page.watching.size], [false, "", 0, 1]);
});

test("a finger's first tap shows the page, the second goes there, and a tap elsewhere closes it", () => {
  const one = open();
  one.page.click(one.links[1]!, "touch");
  one.page.frames(120);
  assert.deepEqual([one.followed, one.seen(), isOpen(one)], [[], [1], true]);
  one.page.click(one.links[2]!, "touch");
  one.page.frames(120);
  assert.deepEqual([one.followed, one.seen()], [[], [2]]);
  one.page.click(one.links[2]!, "touch");
  one.page.frames(120);
  assert.deepEqual([one.followed, isOpen(one)], [[2], false]);
  one.page.click(one.links[0]!, "touch");
  one.page.frames(120);
  one.page.click(one.page.body, "touch");
  one.page.frames(120);
  assert.deepEqual([one.followed, isOpen(one)], [[2], false]);
  one.page.click(one.links[0]!, "mouse");
  assert.deepEqual(one.followed, [2, 0]);
});

test("the keyboard shows it at the focus, Escape closes it and leaves the focus, and Enter goes there", () => {
  const one = open();
  one.page.prefersReduced(true);
  one.page.press("Tab");
  assert.deepEqual([isOpen(one), one.seen(), one.page.waiting()], [true, [0], 0], "with less movement it is there at once");
  one.page.press("Tab");
  mock.timers.tick(300);
  assert.deepEqual([isOpen(one), one.seen()], [true, [1]]);
  assert.ok(one.page.press("Escape").defaultPrevented);
  assert.ok(one.page.active === one.links[1]);
  assert.equal(isOpen(one), false);
  one.page.press("Enter");
  assert.deepEqual(one.followed, [1]);
  one.copy.destroy();
  assert.equal(one.page.waiting(), 0);
});

test("the demo", async () => {
  await checkDemo(demo, () => open());
  await checkDemo(demoFor({ stands: true }), () => open(true));
});
