import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item } from "../dialog/fake-page.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { mount, SHOW } from "./picture-viewer.ts";
import { edges, fitted, heldAs, heldBox, limited, onWay, type Box } from "./way.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const whole = (value: number): number => Math.round(value);
const room: Box = { left: 24, top: 24, width: 1392, height: 800 };

test("large, each shape is whole, as large as the room allows, in its middle and on whole pixels", () => {
  for (const ratio of [1.5, 2 / 3, 1]) {
    const box = fitted(ratio, room, whole);
    assert.ok(box.width <= room.width && box.height <= room.height, "never larger than the room");
    assert.ok(box.width === room.width || box.height === room.height, "it touches two edges of the room");
    assert.ok(Math.abs(box.width / box.height - ratio) < 0.01, "and keeps its shape");
    assert.ok(Math.abs(box.left - room.left - (room.width - box.width) / 2) <= 0.5);
    assert.ok(Math.abs(box.top - room.top - (room.height - box.height) / 2) <= 0.5);
    for (const value of Object.values(box)) assert.equal(value, Math.round(value));
  }
});

test("the two halves meet in the middle of the picture's place, and are out of the window when open", () => {
  for (const middle of [0, 120, 450, 900, -40]) {
    assert.deepEqual(edges(middle, 900, 0, whole), { above: 0, below: 900 });
    const shut = edges(middle, 900, 1, whole);
    assert.equal(shut.above, shut.below, "shut, no gap is left");
    assert.equal(shut.above, Math.min(900, Math.max(0, middle)));
    for (let share = 0; share <= 1; share += 0.1) {
      const { above, below } = edges(middle, 900, share, whole);
      assert.ok(above <= shut.above && below >= shut.below, "on the way, each half is on its own side of the place");
    }
  }
});

test("on its way it goes from its place to its large place in a straight line, and keeps its shape", () => {
  const home = { left: 100, top: 600, width: 150, height: 100 };
  const out = { left: 300, top: 50, width: 900, height: 600 };
  assert.deepEqual(onWay(home, out, 0), home);
  assert.deepEqual(onWay(home, out, 1), out);
  for (let open = 0; open <= 1; open += 0.125) {
    const box = onWay(home, out, open);
    assert.ok(Math.abs(box.width / box.height - 1.5) < 1e-9);
  }
});

test("held where it is: what is held puts it back exactly there", () => {
  const large = fitted(1.5, room, whole);
  for (const box of [{ left: 10, top: 40, width: 300, height: 200 }, { left: -500, top: -100, width: 2400, height: 1600 }]) {
    const back = heldBox(large, heldAs(box, large));
    for (const key of ["left", "top", "width", "height"] as const) assert.ok(Math.abs(back[key] - box[key]) < 1e-9);
  }
});

test("magnified, it is never pulled so far that the ground shows where the picture stood", () => {
  const large = fitted(1, room, whole);
  for (const [x, y] of [[5000, 0], [-5000, 0], [0, 5000], [0, -5000], [300, -200]] as const) {
    const box = heldBox(large, limited(large, { x, y, times: 3 }));
    assert.ok(box.left <= large.left + 1e-9 && box.top <= large.top + 1e-9);
    assert.ok(box.left + box.width >= large.left + large.width - 1e-9 && box.top + box.height >= large.top + large.height - 1e-9);
  }
  assert.deepEqual(limited(large, { x: 40, y: 40, times: 1 }), { x: 0, y: 0, times: 1 });
});

test("the three pictures have three shapes, and their words are real text", () => {
  const markup = render({});
  const sizes = [...markup.matchAll(/<img [^>]*width="(\d+)" height="(\d+)"/g)].map(([, w, h]) => Number(w) / Number(h));
  assert.deepEqual(sizes.map((ratio) => (ratio > 1 ? "wide" : ratio < 1 ? "tall" : "square")).sort(), ["square", "tall", "wide"]);
  for (const words of ["Stairs to the roof", "Harbor at low tide", "Table by the window", "1 of 3", "3 of 3", "Put back"]) assert.ok(markup.includes(`>${words}<`), words);
  assert.equal([...markup.matchAll(/ alt="[^"]{20,}"/g)].length, 3, "each says what is on it");
  assert.equal([...render({ wall: "row" }).matchAll(/xpui-picture-viewer__column"/g)].length, 3);
});

function render(values: object): string {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
}

function open() {
  const page = fakePage();
  const [root] = page.read(render({})) as [Item];
  const [before] = page.read("<button>Before</button>") as [Item];
  page.body.append(before, root);
  const find = (part: string): Item => root.querySelector(`.xpui-picture-viewer__${part}`)!;
  const places = root.querySelectorAll(".xpui-picture-viewer__place");
  places.forEach((place, i) => (place.box = { left: 100 + i * 180, top: 300, width: 160, height: 120 }));
  const panel = find("window");
  panel.box = { left: 0, top: 0, width: 1000, height: 800 };
  find("foot").box = { left: 0, top: 744, width: 1000, height: 56 };
  const copy = mount(asRoot(root));
  const told: [boolean, number][] = [];
  root.addEventListener(SHOW, (({ detail }: CustomEvent) => told.push([detail.open, detail.at])) as never);
  return {
    page, root, places, panel, copy, told, find,
    settle(): void {
      for (let i = 0; i < 120; i++) {
        mock.timers.tick(20);
        page.frames(1, 20);
      }
    },
    away: () => places.map((place) => place.hasAttribute("data-xpui-away")),
  };
}

test("three ways home: Escape, the ground beside it, and 'Put back', each to the place it came from", () => {
  for (const how of ["Escape", "ground", "button"] as const) {
    const { page, places, panel, find, settle, away, told } = open();
    page.click(places[1]!);
    assert.ok(panel.matches(":modal"), "it opens over the page");
    assert.deepEqual(away(), [false, true, false], "its place is bare at once");
    settle();
    if (how === "Escape") page.press("Escape");
    if (how === "ground") {
      const later = performance.now() + 1000; // a second press of a double click, under 400 ms, is not one
      const clock = mock.method(performance, "now", () => later);
      page.pointer("click", find("stage"), { clientX: 2, clientY: 2, detail: 1 });
      clock.mock.restore();
    }
    if (how === "button") page.click(find("close"));
    assert.ok(!panel.matches(":modal"), `${how}: the page is live again at once`);
    assert.equal(page.active, places[1], `${how}: the focus is on the place it went back to`);
    assert.deepEqual(away(), [false, true, false], `${how}: the place stays bare until the picture is there`);
    settle();
    assert.deepEqual(away(), [false, false, false], `${how}: it is home`);
    assert.ok(!panel.checkVisibility(), `${how}: nothing of the window is left`);
    assert.deepEqual(told, [[true, 1], [false, 1]]);
  }
});

test("the arrows go on to the next and the one before, and the count says which, only once each", () => {
  const { page, places, find, settle, told } = open();
  places[0]!.focus();
  page.press("Enter");
  settle();
  page.press("ArrowRight");
  settle();
  page.press("ArrowRight");
  page.press("ArrowRight"); // there is none after the last
  settle();
  assert.equal(find("said").textContent, "Table by the window, 3 of 3");
  assert.equal(find("next").getAttribute("aria-disabled"), "true");
  assert.equal(find("previous").getAttribute("aria-disabled"), "false");
  page.press("Home");
  settle();
  assert.deepEqual(told.map(([, at]) => at), [0, 1, 2, 0]);
  page.press("Escape");
  settle();
  assert.equal(page.active, places[0], "it goes home to where it is now, the first one");
});

test("destroyed, it lets go of everything and can be mounted again", () => {
  const { page, places, panel, copy, root, settle } = open();
  page.click(places[2]!);
  settle();
  copy.destroy();
  assert.ok(!panel.matches(":modal"));
  assert.ok(places.every((place) => !place.hasAttribute("data-xpui-away")));
  assert.ok(!root.hasAttribute("data-xpui-live"));
  const again = mount(asRoot(root));
  page.click(places[0]!);
  assert.ok(panel.matches(":modal"));
  again.destroy();
});

test("a place of a fraction of a pixel still opens its picture in its own shape, the same scale both ways", () => {
  const { page, places, root, settle } = open();
  places[2]!.box = { left: 100.3, top: 300.6, width: 146.844, height: 146.844 };
  page.click(places[2]!);
  settle();
  const picture = root.querySelectorAll(".xpui-picture-viewer__picture")[2]!;
  const style = picture.style as unknown as Record<string, string>;
  const [across, down] = /scale\(([\d.]+), ([\d.]+)\)/.exec(style["transform"]!)!.slice(1).map(Number) as [number, number];
  assert.ok(Math.abs(across - down) < 1e-9, `${across} and ${down}`);
  assert.equal(parseFloat(style["width"]!) * across, parseFloat(style["height"]!) * down, "large, it is a square");
});

/** What the browser's observers would say now: the fake page only calls them when told to. */
const tellWatchers = (page: ReturnType<typeof fakePage>, isIntersecting: boolean): void => {
  for (const watcher of [...page.watching]) watcher.told([{ isIntersecting }]);
};

test("hidden by the page while it is open, it goes home at once and leaves the page live", () => {
  const { page, root, places, panel, settle, away, told } = open();
  page.click(places[1]!);
  settle();
  root.setAttribute("hidden", "");
  tellWatchers(page, false);
  assert.ok(!panel.matches(":modal"), "the page is not held by a window nobody sees");
  assert.deepEqual(away(), [false, false, false], "nothing is left on its way");
  assert.deepEqual(told, [[true, 1], [false, 1]]);
  page.frames(1, 20); // the one frame that closing had asked for finds everything at its end
  assert.equal(page.waiting(), 0, "and nothing runs on");
  assert.deepEqual(away(), [false, false, false]);
  root.removeAttribute("hidden");
  page.click(places[0]!);
  assert.ok(panel.matches(":modal"), "shown again, it opens as before");
});

test("a viewer that can't be seen opens nothing, by a press or by a call", () => {
  const { page, root, places, panel, copy, told } = open();
  root.setAttribute("hidden", "");
  copy.open(1);
  page.click(places[2]!);
  assert.ok(!panel.matches(":modal"));
  assert.deepEqual(told, []);
});

test("taken out of the page while it is open, it is closed; put back, it opens again", () => {
  const { page, root, places, panel, settle, told } = open();
  page.click(places[1]!);
  settle();
  root.remove();
  tellWatchers(page, false);
  assert.deepEqual(told, [[true, 1], [false, 1]]);
  settle();
  page.body.append(root);
  page.click(places[2]!);
  assert.ok(panel.matches(":modal"));
  assert.deepEqual(told.at(-1), [true, 2]);
});

test("open() with a number that is no picture does nothing", () => {
  const { copy, panel, told } = open();
  for (const wrong of [1.5, -1, 3, Number.NaN, Infinity]) assert.doesNotThrow(() => copy.open(wrong), String(wrong));
  assert.ok(!panel.matches(":modal"));
  assert.deepEqual(told, []);
});

test("destroyed while it is open, the page is told that it closed", () => {
  const { page, places, copy, settle, told } = open();
  page.click(places[0]!);
  settle();
  copy.destroy();
  assert.deepEqual(told, [[true, 0], [false, 0]]);
});

test("the demo", async () => {
  await checkDemo(demo, () => {
    const one = open();
    return {
      page: one.page,
      copy: one.copy,
      use: () => one.page.click(one.places[1]!),
      look: () => ({ open: one.panel.matches(":modal"), away: one.away(), said: one.find("said").textContent }),
    };
  });
});

/**
 * Moved in one go (`parent.append(root)` in one task): the browser takes the dialog out of the top layer and keeps it `open`, and
 * hides the pictures' popovers, without an event and without telling any observer. The fake page has no top layer, so the test
 * says the same.
 */
function moveInOneGo(root: Item, panel: Item): void {
  const parent = root.parentNode!;
  root.remove();
  parent.append(root);
  const own = panel.matches.bind(panel);
  Object.defineProperty(panel, "matches", { value: (selector: string) => (selector === ":modal" ? false : own(selector)), configurable: true });
  for (const picture of root.querySelectorAll(".xpui-picture-viewer__picture")) picture.hidePopover();
}

test("moved in one go while it is open, it goes home on the next frame or the next press, and the page hears it", () => {
  for (const next of ["frame", "press", "key"] as const) {
    const { page, root, places, panel, settle, away, told } = open();
    page.click(places[1]!);
    if (next !== "frame") settle();
    moveInOneGo(root, panel);
    if (next === "frame") page.frames(1, 20);
    if (next === "press") page.pointer("pointerdown", page.body);
    if (next === "key") page.body.dispatchEvent(new Event("keydown", { bubbles: true }));
    assert.deepEqual(told, [[true, 1], [false, 1]], next);
    settle();
    assert.deepEqual(away(), [false, false, false], `${next}: nothing is left away`);
    assert.ok(!panel.open && !panel.checkVisibility(), `${next}: nothing of the window is left`);
    delete (panel as { matches?: unknown }).matches; // closed, it is a plain dialog again, which the browser can put over the page
    page.click(places[2]!);
    assert.ok(panel.matches(":modal"), `${next}: it opens again`);
    assert.deepEqual(told.at(-1), [true, 2]);
  }
});

test("opened by the page itself while the viewer is hidden, the window closes again at once", async () => {
  const { root, panel, told } = open();
  root.setAttribute("hidden", "");
  panel.showModal(); // as by command="show-modal" on a button of the page
  await new Promise(setImmediate);
  assert.ok(!panel.matches(":modal"), "no window that nobody sees holds the page");
  assert.ok(!panel.open);
  assert.deepEqual(told, []);
});

test("closed by the page (its own close(), or a second back gesture), it goes home the usual way, and the page hears it once", async () => {
  const { page, places, panel, settle, away, told } = open();
  page.click(places[1]!);
  settle();
  panel.close(); // the browser gives the focus back inside this call, before the close event comes
  await new Promise(setImmediate);
  assert.ok(!panel.matches(":modal"));
  assert.deepEqual(away(), [false, true, false], "it is on its way home, not there at once");
  settle();
  assert.deepEqual(away(), [false, false, false]);
  assert.deepEqual(told, [[true, 1], [false, 1]]);
});

test("a copy that was destroyed leaves alone a window that a newer one has open", () => {
  const { page, root, places, panel, copy } = open();
  copy.destroy();
  const newer = mount(asRoot(root));
  page.click(places[0]!);
  assert.ok(panel.matches(":modal"));
  copy.open(1); // a handle that was kept from before
  assert.ok(panel.matches(":modal"), "the newer one is still open");
  newer.destroy();
});
