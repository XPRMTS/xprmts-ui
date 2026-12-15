import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage } from "../../../test/support/panels.ts";
import { attributes, normalizeValues, rootAttributes } from "../../core/index.ts";
import { springMotion } from "../../core/spring.ts";
import { CHANGE, mount } from "./carousel.ts";
import { demo } from "./demo.ts";
import { carouselInside } from "./markup.ts";
import { piece } from "./piece.ts";
import { prints } from "./prints.ts";
import { glideOf, itemAt, landingOf, nearestOf, pictureOf, restOf, rowOf, type Room } from "./way.ts";

const widths = [120, 217, 160, 233, 101, 167, 139, 212];
const row = rowOf(widths, 20);
const room: Room = { width: 340, scale: 0.25, cut: 3, snap: (value) => value };
const end = restOf(row, row.length - 1);

test("at rest the opening is exactly the item in the middle, and all that is seen small is whole", () => {
  row.forEach(({ start, width }, i) => {
    const picture = pictureOf(row, restOf(row, i), room);
    assert.ok(Math.abs(picture.start - start) < 1e-6 && Math.abs(picture.end - start - width) < 1e-6);
    assert.ok(Math.abs(picture.from + picture.to - 340) < 1e-6, "it stands in the middle");
    assert.deepEqual(picture.small.filter((one) => one.from !== 0 || one.to !== widths[one.i]).length, 0);
    assert.ok(picture.small.every((one) => one.i !== i));
  });
});

test("on every pixel of the way each part of an item is there once: large, or small beside it", () => {
  let before = pictureOf(row, 0, room);
  for (let at = 0; at <= end; at += 1) {
    const picture = pictureOf(row, at, room);
    const { from, to, start, small } = picture;
    assert.ok(from >= 31 && to <= 309, "room for the small ones stays on both sides");
    assert.ok(to - from >= 99, `${at}: the opening never gets narrower than an item`);
    assert.ok(Math.abs(from - start - (170 - at - 60)) < 1e-6, "the large row stands exactly where it is scrolled to");
    assert.ok(picture.start >= before.start - 1e-6 && picture.end >= before.end - 1e-6, `${at}: no edge goes back`);
    assert.equal(new Set(small.map(({ i }) => i)).size, small.length);
    for (const one of small) {
      const left = one.x + one.from * room.scale;
      const right = one.x + one.to * room.scale;
      assert.ok(right <= from - 3 + 1e-6 || left >= to + 3 - 1e-6, "a small one never lies on the large ones");
    }
    before = picture;
  }
});

test("halfway both pictures are more than a strip", () => {
  for (let i = 0; i + 1 < row.length; i++) {
    const { start, end } = pictureOf(row, (restOf(row, i) + restOf(row, i + 1)) / 2, room);
    assert.ok(row[i]!.start + widths[i]! - start > 80, `${i}`);
    assert.ok(end - row[i + 1]!.start > 80, `${i + 1}`);
  }
});

test("a point of the room belongs to the item that is seen there", () => {
  const picture = pictureOf(row, restOf(row, 2), room);
  assert.equal(itemAt(row, 170, picture, room), 2);
  for (const { i, x, from, to } of picture.small) assert.equal(itemAt(row, x + ((from + to) / 2) * room.scale, picture, room), i);
});

test("let go it lands on an item ahead, the further the faster, and a slow pull counts from a third of the way", () => {
  const at = (i: number, share: number) => restOf(row, i) + (restOf(row, i + 1) - restOf(row, i)) * share;
  assert.equal(landingOf(row, at(2, 0.1), 500, restOf(row, 2)), 3);
  assert.equal(landingOf(row, at(2, 0.9), -500, restOf(row, 3)), 2);
  assert.ok(landingOf(row, at(1, 0.2), 6000, restOf(row, 1)) > 3);
  assert.equal(landingOf(row, at(2, 0.3), 0, restOf(row, 2)), 2);
  assert.equal(landingOf(row, at(2, 0.4), 0, restOf(row, 2)), 3);
  assert.equal(landingOf(row, at(2, 0.6), 0, restOf(row, 3)), 2);
  assert.equal(landingOf(row, at(2, 0.9), 0, restOf(row, 3)), 3, "put down near where it was, it goes back there");
  assert.equal(landingOf(row, at(2, 0.9), -80, restOf(row, 3)), 2, "still moving, it never turns back");
  assert.equal(landingOf(row, at(2, 0.1), 80, restOf(row, 2)), 3);
  assert.equal(landingOf(row, 0, -4000, 0), 0);
  assert.equal(landingOf(row, end, 4000, end), 7);
});

test("however fast it is let go, it never goes past its item", () => {
  for (const way of [-300, -40, -3, 3, 40, 300]) for (const speed of [-9000, -400, 0, 400, 2500, 9000]) {
    const glide = glideOf(way, speed, { min: 300, max: 1600 });
    const at = springMotion({ stiffness: glide.stiffness, zeta: 1 }, { from: 0, to: way, velocity: glide.speed, px: 1 });
    let last = 0;
    for (let seconds = 0; seconds < 1.5; seconds += 1 / 120) {
      const { value } = at(seconds);
      assert.ok(Math.sign(way) * (value - last) >= -1e-9 && Math.abs(value) <= Math.abs(way) + 1e-9, `${way} at ${speed}`);
      last = value;
    }
  }
});

mock.timers.enable({ apis: ["setTimeout"] });

/** The fake page knows no layout and no scrolling, so the row's sizes are given here. */
function open(works = prints, dir = "ltr", before = 0, focused = -1, wide0 = 340) {
  const page = fakePage();
  const values = normalizeValues(piece, {});
  const root = page.read(`<section ${attributes(rootAttributes(piece, values))} dir="${dir}">${carouselInside(works, { label: "Prints" })}</section>`)[0]!;
  page.body.append(root);
  const all = (name: string) => root.querySelectorAll(`.xpui-carousel__${name}`);
  const scroller = all("scroller")[0]!;
  if (works.length > 0) {
    all("room")[0]!.box = { left: 100, top: 100, width: wide0, height: 200 };
    scroller.box = { left: 100, top: 100, width: wide0, height: 200 };
    all("item").forEach((item, i) => (item.box = { left: 0, top: 0, width: widths[i]!, height: 200 }));
    const view = page.window as unknown as { getComputedStyle(of: object): object };
    const styles = view.getComputedStyle;
    view.getComputedStyle = (of) => ({ ...styles(of as never), columnGap: "20px" });
    // where the row stood before the script came, as the page scrolled it
    let at = before;
    // with the script the row has room before the first and after the last; without it, or after destroy, it ends at its last picture
    const spots = rowOf(widths.slice(0, works.length), 20);
    const strip = all("row")[0]! as unknown as { style: Record<string, string> };
    const padded = (): boolean => strip.style.paddingInline !== "";
    const wide = (): number => (padded() ? restOf(spots, works.length - 1) + wide0 : spots.at(-1)!.start + spots.at(-1)!.width);
    const most = (): number => Math.max(0, wide() - wide0);
    const clamp = (to: number): number => (dir === "rtl" ? Math.max(-most(), Math.min(0, to)) : Math.min(most(), Math.max(0, to)));
    Object.defineProperty(scroller, "scrollLeft", {
      get: () => clamp(at),
      set: (to: number) => {
        at = clamp(to);
        scroller.dispatchEvent(new Event("scroll"));
      },
    });
    Object.defineProperty(scroller, "scrollWidth", { get: wide });
    Object.defineProperty(scroller, "clientWidth", { get: () => wide0 });
  }
  if (focused >= 0) {
    page.byKey = true;
    all("link")[focused]!.focus();
  }
  const copy = mount(asRoot(root));
  const changes: number[] = [];
  asRoot(root).addEventListener(CHANGE, (event) => changes.push((event as CustomEvent<{ index: number }>).detail.index));
  const where = (): number => (scroller as unknown as { scrollLeft: number }).scrollLeft;
  const word = (name: string) => [all(name)[0]!.getAttribute("data-xpui-state"), all(name)[0]!.getAttribute("aria-disabled")];
  return { page, root, copy, scroller, changes, where, word, all, look: () => [where(), word("back"), word("next"), copy.at()] };
}

test("Back and Next go one further each time, and say where it doesn't go on", () => {
  const one = open();
  assert.deepEqual([one.word("back"), one.word("next")], [["resting", "true"], [null, null]]);
  for (let i = 0; i < 3; i++) one.page.click(one.all("next")[0]!);
  assert.deepEqual(one.changes, [], "the page hears of it once it's true");
  one.page.frames(120);
  assert.deepEqual([one.copy.at(), one.changes, one.where()], [3, [3], restOf(row, 3)]);
  for (let i = 0; i < 9; i++) one.page.click(one.all("next")[0]!);
  one.page.frames(160);
  assert.deepEqual([one.copy.at(), one.word("next"), one.word("back")], [7, ["resting", "true"], [null, null]]);
  assert.equal(one.page.waiting(), 0, "with no hand on it everything rests");
});

test("the keys go both ways, also where the row is written from the right", () => {
  for (const [dir, onward, backward] of [["ltr", "ArrowRight", "ArrowLeft"], ["rtl", "ArrowLeft", "ArrowRight"]] as const) {
    const one = open(prints, dir);
    one.scroller.focus();
    const press = (key: string): number => {
      one.page.press(key);
      one.page.frames(160);
      return one.copy.at();
    };
    assert.deepEqual([onward, onward, backward, "End", "Home", backward].map(press), [1, 2, 1, 7, 0, 0], dir);
    assert.equal(one.page.press("ArrowDown").defaultPrevented, false, "up and down scroll the page");
  }
});

test("the row goes exactly where the hand goes, and a pull presses nothing", () => {
  const works = prints.map((print) => ({ ...print, href: "#there" }));
  for (const [dir, sign] of [["ltr", 1], ["rtl", -1]] as const) {
    const one = open(works, dir);
    const on = one.all("link")[0]!;
    // a hand at 60 frames a second: 3 px a frame is a slow pull
    const hand = (type: string, x: number, frame: number, more = {}) => one.page.pointer(type, on, { clientX: x, clientY: 150, buttons: 1, at: 1000 + frame * 16, ...more });
    hand("pointerdown", 270, 0);
    for (let i = 1; i <= 40; i++) {
      hand("pointermove", 270 - sign * i * 3, i);
      assert.equal(one.where(), sign * i * 3);
    }
    hand("pointerup", 270 - sign * 120, 41, { buttons: 0 });
    const click = Object.assign(new Event("click", { bubbles: true, cancelable: true, composed: true }), { detail: 1, clientX: 150, clientY: 150 });
    on.dispatchEvent(click);
    assert.ok(click.defaultPrevented);
    one.page.frames(160);
    assert.deepEqual([one.copy.at(), one.where()], [1, sign * restOf(row, 1)]);
  }
});

test("moves that come a millisecond apart are no throw across the whole row", () => {
  const one = open();
  const on = one.all("scroller")[0]!;
  const hand = (type: string, x: number, more = {}) => one.page.pointer(type, on, { clientX: x, clientY: 150, buttons: 1, at: 1000, ...more });
  hand("pointerdown", 270);
  [250, 230, 210].forEach((x, i) => hand("pointermove", x, { at: 1001 + i }));
  hand("pointerup", 210, { buttons: 0, at: 1004 });
  one.page.frames(160);
  // 60 px in one frame is a quick throw: one picture further than a slow pull, and nowhere near the end
  assert.deepEqual([one.copy.at(), one.where()], [2, restOf(row, 2)]);
});

const linked = prints.map((print) => ({ ...print, href: `#${print.title}` }));

test("keys take the focus along to the link in the middle, and only that link is a stop of Tab", () => {
  const one = open(linked);
  const links = [...one.all("link")];
  const stops = (): number[] => links.map((link) => link.tabIndex);
  assert.deepEqual(stops(), [0, -1, -1, -1, -1, -1, -1, -1]);
  one.page.byKey = true;
  links[0]!.focus();
  one.page.press("ArrowRight");
  assert.equal(one.page.active, links[1], "Enter now opens the one in the middle");
  one.page.frames(160);
  assert.deepEqual([one.copy.at(), stops()], [1, [-1, 0, -1, -1, -1, -1, -1, -1]]);
  one.page.press("End");
  one.page.frames(160);
  mock.timers.tick(5000);
  assert.equal(one.page.active, links[7]);
  const region = [...one.page.document.inside()].find((at) => at.hasAttribute("data-xpui-region"));
  assert.deepEqual(region?.nodes.map((line) => (line as unknown as { textContent: string }).textContent) ?? [], [], "the link that has the focus is read, so nothing is said besides");
  one.copy.go(3);
  assert.equal(one.page.active, links[3], "a page that moves it takes the focus along too");
  one.page.frames(160);
  one.copy.destroy();
  assert.deepEqual(stops(), [0, 0, 0, 0, 0, 0, 0, 0], "destroy gives every link back to Tab");
});

test("the focus stays where it is when it isn't in the row", () => {
  const one = open(linked);
  one.page.click(one.all("next")[0]!);
  const next = one.all("next")[0]!;
  assert.equal(one.page.active, next);
  one.page.frames(160);
  assert.equal(one.page.active, next);
});

test("each name is read once: the row is the carousel, and a linked picture is its caption", () => {
  const values = normalizeValues(piece, {});
  const section = piece.markup(attributes(rootAttributes(piece, values)), values as never).toString();
  assert.equal((section.match(/aria-label="Prints"/g) ?? []).length, 1, "only the row says Prints");
  const one = open(linked);
  const scroller = one.all("scroller")[0]!;
  assert.deepEqual([scroller.getAttribute("aria-roledescription"), scroller.getAttribute("aria-label")], ["carousel", "Prints"]);
  const link = one.all("link")[1]!;
  const caption = one.all("caption")[1]!;
  assert.deepEqual([link.getAttribute("aria-label"), caption.getAttribute("aria-hidden")], ["Harbor, 2 of 8", "true"]);
  const plain = open();
  assert.equal(plain.all("caption")[1]!.getAttribute("aria-hidden"), null, "without a link the caption is what is read");
});

test("a row the page scrolled before the script came stays on the picture that was in view", () => {
  const one = open(prints, "ltr", restOf(row, 4) + 30);
  assert.deepEqual([one.copy.at(), one.where(), one.changes], [4, restOf(row, 4), []]);
  assert.deepEqual([one.word("back")[0], one.word("next")[0]], [null, null]);
});

/** The attributes an element has, by name. */
const namesOf = (at: object): string[] => [...(at as { given: Map<string, string> }).given.keys()];

const said = (one: ReturnType<typeof open>): string[] =>
  [...one.page.document.inside()].find((at) => at.hasAttribute("data-xpui-region"))?.nodes.map((line) => (line as unknown as { textContent: string }).textContent) ?? [];

test("in a row of linked and plain pictures, a key that comes to a plain one says it", () => {
  const one = open(prints.map((print, i) => (i === 1 ? print : { ...print, href: `#${print.title}` })));
  const links = [...one.all("link")];
  one.page.byKey = true;
  links[0]!.focus();
  one.page.press("ArrowRight");
  one.page.frames(160);
  mock.timers.tick(5000);
  assert.deepEqual([one.copy.at(), one.page.active === one.scroller, said(one)], [1, true, ["Harbor 2 of 8"]]);
  one.page.press("ArrowRight");
  one.page.frames(160);
  mock.timers.tick(5000);
  assert.deepEqual([one.copy.at(), one.page.active === one.scroller], [2, true], "from the row the focus stays on the row");
});

test("a row at its end stays on the last picture, without the script's room and after destroy", () => {
  const unpadded = rowOf(widths, 20);
  const end = unpadded.at(-1)!.start + unpadded.at(-1)!.width - 340;
  assert.equal(nearestOf(row, end), 6, "the end of a row without room is nearer the one before the last");
  assert.equal(open(prints, "ltr", end).copy.at(), 7);
  const one = open();
  one.copy.go(7, "at once");
  one.copy.destroy();
  assert.ok(one.where() < restOf(row, 7), "without its room the row stands short of the last one's rest");
  assert.equal(mount(asRoot(one.root)).at(), 7);
});

test("destroyed and mounted again, it stands where it stood, also where the row without its room can't reach that picture", () => {
  // in a 600 px room the row without the script's room ends at 889: pictures 6 and 7 (5 and 6 here) rest beyond it
  for (const i of [5, 6, 4, 7]) {
    const one = open(prints, "ltr", 0, -1, 600);
    one.copy.go(i, "at once");
    one.copy.destroy();
    assert.equal(mount(asRoot(one.root)).at(), i, `${i}`);
    assert.equal(namesOf(one.root).some((name) => name.startsWith("data-xpui-carousel")), false, "nothing is written on the root");
  }
});

test("a row that has another number of pictures when it is mounted again goes by where it stands", () => {
  const one = open(prints, "ltr", 0, -1, 600);
  one.copy.go(5, "at once");
  one.copy.destroy();
  one.all("item")[7]!.remove();
  // 889 is the end of the row without its room: with seven pictures that end is the last one, 6
  assert.equal(mount(asRoot(one.root)).at(), 6);
});

test("a row the page scrolled after destroy goes by where the page left it", () => {
  const one = open(prints, "ltr", 0, -1, 600);
  one.copy.go(5, "at once");
  one.copy.destroy();
  (one.scroller as unknown as { scrollLeft: number }).scrollLeft = 0;
  assert.equal(mount(asRoot(one.root)).at(), 0);
});

test("a picture that has the focus when the script comes is where the row stands, and the focus stays on it", () => {
  const one = open(linked, "ltr", 0, 3);
  const links = [...one.all("link")];
  assert.deepEqual([one.copy.at(), one.page.active === links[3], one.changes], [3, true, []]);
  assert.deepEqual(links.map((link) => link.tabIndex), [-1, -1, -1, 0, -1, -1, -1, -1]);
});

test("less movement: it stands there at once", () => {
  const one = open();
  one.page.prefersReduced(true);
  one.copy.go(4);
  assert.deepEqual([one.copy.at(), one.where(), one.page.waiting()], [4, restOf(row, 4), 0]);
});

test("nothing in it, or one: there is nowhere to go, and it still stands", () => {
  const none = open([]);
  none.copy.go(2);
  assert.equal(none.copy.at(), -1);
  assert.match(none.root.textContent, /Nothing here yet/);
  const one = open(prints.slice(0, 1));
  one.copy.go(5);
  assert.deepEqual([one.copy.at(), one.word("back")[0], one.word("next")[0]], [0, "resting", "resting"]);
});

test("destroyed halfway on its way, nothing of it is left on the page, and mounted again it stands on where it was going, silently", () => {
  const one = open();
  one.copy.go(3);
  one.page.frames(4);
  one.copy.destroy();
  one.page.frames(1);
  assert.equal(one.page.waiting(), 0, "the frame asked for before stops there");
  assert.deepEqual([one.root.hasAttribute("data-xpui-ready"), one.all("one").length, one.all("name").length, one.page.watching.size], [false, 0, 0, 0]);
  const fresh = one.page.read(`<section ${attributes(rootAttributes(piece, normalizeValues(piece, {})))} dir="ltr"></section>`)[0]!;
  assert.deepEqual(namesOf(one.root), namesOf(fresh), "the root has the attributes it came with, and no note");
  const again = mount(asRoot(one.root));
  assert.deepEqual([again.at(), one.changes], [3, []], "mounted again, it stands on the picture it was going to, and the page hears nothing");
});

test("the demo", () => checkDemo(demo, () => {
  const one = open();
  return { ...one, use: () => one.page.click(one.all("next")[0]!) };
}));
test("nearest", () => assert.equal(nearestOf(row, end + 50), 7));
