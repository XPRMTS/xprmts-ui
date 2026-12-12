import assert from "node:assert/strict";
import { test } from "node:test";
import { ADRIFT, createFloating, inOwnPixels, roomIn, stand, upward, type Align, type FloatingOptions, type Place, type Side } from "../src/behaviours/floating.ts";
import { openPage } from "./support/page.ts";

const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });
/** A window of 1000 by 800 with 8 free at each edge. */
const ROOM = box(8, 8, 984, 784);

interface Case {
  readonly name: string;
  readonly opener: readonly [left: number, top: number, width: number, height: number];
  readonly panel: readonly [width: number, height: number];
  readonly side?: Side;
  readonly align?: Align;
  readonly rtl?: boolean;
  readonly room?: ReturnType<typeof box>;
  readonly is: Partial<ReturnType<typeof stand>>;
}

const MIDDLE = [400, 300, 100, 40] as const;
const cases: readonly Case[] = [
  { name: "below", opener: MIDDLE, panel: [200, 150], is: { side: "below", left: 400, top: 344, joint: 50, height: 150 } },
  { name: "above", opener: MIDDLE, panel: [200, 150], side: "above", is: { side: "above", left: 400, top: 146 } },
  { name: "at the start", opener: MIDDLE, panel: [200, 150], side: "start", is: { side: "start", left: 196, top: 300, joint: 20 } },
  { name: "at the end", opener: MIDDLE, panel: [200, 150], side: "end", is: { side: "end", left: 504, top: 300, joint: 20 } },
  { name: "below, centred", opener: MIDDLE, panel: [200, 150], align: "center", is: { left: 350, joint: 100 } },
  { name: "below, at the end", opener: MIDDLE, panel: [200, 150], align: "end", is: { left: 300, joint: 150 } },
  { name: "at the end, centred", opener: MIDDLE, panel: [200, 150], side: "end", align: "center", is: { top: 245, joint: 75 } },
  { name: "at the end, lower edges", opener: MIDDLE, panel: [200, 150], side: "end", align: "end", is: { top: 190, joint: 130 } },

  { name: "turns above when below is too low", opener: [400, 700, 100, 40], panel: [200, 150], is: { side: "above", top: 546 } },
  { name: "turns below when above is too low", opener: [400, 50, 100, 40], panel: [200, 150], side: "above", is: { side: "below", top: 94 } },
  { name: "turns to the start", opener: [850, 300, 100, 40], panel: [200, 150], side: "end", is: { side: "start", left: 646 } },
  { name: "turns to the end", opener: [50, 300, 100, 40], panel: [200, 150], side: "start", is: { side: "end", left: 154 } },
  { name: "stays when the other side is no better", opener: [400, 300, 100, 40], panel: [200, 900], is: { side: "below", height: 320, most: 320 } },
  { name: "fits to the pixel and stays", opener: [400, 598, 100, 40], panel: [200, 150], is: { side: "below", top: 642, height: 150 } },

  { name: "near the right edge the right edges line up", opener: [940, 300, 40, 40], panel: [200, 150], is: { align: "end", left: 780, joint: 180 } },
  { name: "near the left edge the left edges line up", opener: [20, 300, 40, 40], panel: [200, 150], align: "end", is: { align: "start", left: 20, joint: 20 } },
  { name: "centred, it takes the edge that fits", opener: [940, 300, 40, 40], panel: [200, 150], align: "center", is: { align: "end", left: 780 } },
  { name: "right to left, the left edges near the left edge", opener: [20, 300, 40, 40], panel: [200, 150], rtl: true, is: { align: "end", left: 20 } },
  { name: "near the lower edge the lower edges line up", opener: [400, 740, 100, 40], panel: [200, 150], side: "end", is: { side: "end", align: "end", top: 630 } },
  { name: "shifts where neither edge fits", opener: [150, 300, 100, 40], panel: [300, 150], room: box(8, 8, 374, 784), is: { align: "start", left: 82, joint: 118 } },
  { name: "shifts in from the left", opener: [0, 300, 40, 40], panel: [200, 150], align: "end", is: { left: 8, joint: 12 } },
  { name: "the joint stays on the panel", opener: [-90, 300, 40, 40], panel: [200, 150], is: { left: 8, joint: 0 } },

  { name: "gets lower with less room", opener: [400, 300, 100, 40], panel: [200, 600], room: box(8, 8, 984, 560), is: { side: "above", height: 288, top: 8 } },
  { name: "never lower than two rows: it covers its opener", opener: [400, 50, 100, 40], panel: [200, 300], room: box(8, 8, 984, 130), is: { height: 96, top: 42 } },
  { name: "in a window lower than that", opener: [400, 20, 100, 40], panel: [200, 300], room: box(8, 8, 984, 60), is: { height: 60, top: 8 } },
  { name: "in no window at all", opener: [0, 0, 0, 0], panel: [0, 0], room: box(8, 8, -16, -16), is: { width: 0, height: 0, joint: 0 } },
  { name: "wider than the room, beside it", opener: [100, 300, 200, 40], panel: [300, 150], side: "end", room: box(8, 8, 374, 784), is: { side: "start", left: 8 } },

  { name: "right to left, below", opener: MIDDLE, panel: [200, 150], rtl: true, is: { side: "below", align: "start", left: 300, joint: 150 } },
  { name: "right to left, at its end", opener: MIDDLE, panel: [200, 150], rtl: true, align: "end", is: { left: 400 } },
  { name: "right to left, the start is right", opener: MIDDLE, panel: [200, 150], rtl: true, side: "start", is: { side: "start", left: 504, top: 300 } },
  { name: "right to left, the end turns", opener: [50, 300, 100, 40], panel: [200, 150], rtl: true, side: "end", is: { side: "start", left: 154 } },

  { name: "the seen part of a zoomed page", opener: [520, 420, 100, 40], panel: [200, 150], room: box(508, 408, 300, 250), is: { left: 520, top: 464 } },
];

for (const { name, opener, panel, side = "below", align = "start", rtl = false, room = ROOM, is } of cases) {
  test(`place: ${name}`, () => {
    const found = stand(box(...opener), { width: panel[0], height: panel[1] }, room, { side, align, gap: 4, most: 320, rtl });
    assert.deepEqual(Object.fromEntries(Object.keys(is).map((key) => [key, found[key as keyof Place]])), is);
    for (const value of Object.values(found)) assert.ok(typeof value === "string" || Number.isFinite(value), `${value}`);
  });
}

test("the room is what is seen of the page: moved, zoomed in, and less what stays free", () => {
  assert.deepEqual(roomIn({ offsetLeft: 0, offsetTop: 0, width: 1000, height: 800 }, 8, 1), ROOM);
  assert.deepEqual(roomIn({ offsetLeft: 300, offsetTop: 200, width: 500, height: 400 }, 8, 1), box(308, 208, 484, 384));
});

for (const zoom of [1.5, 0.75]) {
  test(`in a parent with a zoom of ${zoom}, all of it is counted in the panel's own pixels`, () => {
    // on the screen: an opener of 100 by 40 own pixels, in a window of 900 by 600
    const opener = inOwnPixels(box(60 * zoom, 30 * zoom, 100 * zoom, 40 * zoom), zoom);
    const room = roomIn({ offsetLeft: 0, offsetTop: 0, width: 900, height: 600 }, 8, zoom);
    const found = stand(opener, { width: 200, height: 150 }, room, { side: "below", align: "center", gap: 4, most: 320, rtl: false });
    assert.deepEqual([found.left, found.top, found.joint, found.height], [10, 74, 100, 150]);
    assert.equal(room.right, 900 / zoom - 8);
    const low = stand(inOwnPixels(box(0, 560, 100, 40), zoom), { width: 200, height: 150 }, room, { side: "below", align: "start", gap: 4, most: 320, rtl: false });
    assert.deepEqual([low.side, low.top + low.height], ["above", 560 / zoom - 4]);
  });
}

/** As much of an opener and a panel as `createFloating` touches: no layout, only what is asked of the browser. */
function floating(options: FloatingOptions = {}) {
  const page = openPage();
  const watching = new Set<object>();
  class Watcher {
    readonly tell: (entries: object[]) => void;
    constructor(tell: (entries: object[]) => void) {
      this.tell = tell;
    }
    observe(): void {
      watching.add(this);
    }
    disconnect(): void {
      watching.delete(this);
    }
  }
  class Sight extends Watcher {}
  const size = { width: "200px", height: "150px", drawn: true, zoom: "1" };
  const css = {
    /** What the browser answers: the width that was written, and its own while none is. */
    get width(): string {
      return (panel.style["width"] as string) || size.width;
    },
    get height() {
      return size.height;
    },
    scrollMarginTop: "4px",
    direction: "ltr",
    getPropertyValue: () => size.zoom,
  };
  const view = Object.assign(new EventTarget(), {
    visualViewport: Object.assign(new EventTarget(), { offsetLeft: 0, offsetTop: 0, width: 1000, height: 800 }),
    getComputedStyle: () => css,
    ResizeObserver: Watcher,
    IntersectionObserver: Sight,
  });
  const element = (rect: object): EventTarget & { isConnected: boolean; readonly style: Record<string, unknown>; rect: object } => {
    const style: Record<string, unknown> = { removeProperty: (name: string) => delete style[name.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase())] };
    const at = Object.assign(new EventTarget(), { nodeType: 1, parentNode: null, isConnected: true, style, rect, getClientRects: () => (size.drawn ? [1] : []), getBoundingClientRect: () => at.rect });
    return at;
  };
  const opener = element(box(400, 300, 100, 40));
  const calls: string[] = [];
  const panel = Object.assign(element({}), {
    ownerDocument: { defaultView: view },
    popover: null as string | null,
    shown: false,
    scrollHeight: 150,
    clientHeight: 150,
    scrollTop: 0,
    offsetHeight: 150,
    lists: [] as object[],
    querySelectorAll: () => panel.lists,
    matches: () => panel.shown,
    showPopover: () => void (calls.push("show"), (panel.shown = true)),
    hidePopover: () => void (calls.push("hide"), (panel.shown = false)),
  });
  const life = new AbortController();
  const places: Place[] = [];
  const copy = createFloating({ opener: opener as unknown as HTMLElement, panel: panel as unknown as HTMLElement, signal: life.signal }, options, (place) => places.push(place));
  const sight = (isIntersecting: boolean): void => [...watching].find((one) => one instanceof Sight)!.tell([{ isIntersecting }]);
  return { page, view, size, opener, panel, calls, life, places, watching, sight, ...copy };
}

test("it is placed when it is shown, and hidden from the moment it is mounted", () => {
  const { show, panel, places } = floating();
  assert.equal(panel.popover, "manual");
  show();
  assert.deepEqual(places, [{ side: "below", align: "start", width: 200.02, height: 150, joint: 50 }]);
  assert.equal(panel.style["top"], "344px");
});

test("a hide that comes late belongs to the opening it came from", () => {
  const { show, hide, panel, calls } = floating();
  const first = show();
  const second = show(); // opened again while it was still closing
  first();
  assert.equal(panel.shown, true);
  second();
  assert.equal(panel.shown, false);
  show();
  second();
  assert.equal(panel.shown, true);
  hide();
  assert.deepEqual(calls, ["show", "hide", "show", "hide"]);
});

test("scrolling and resizing place it again, once a frame, and nothing waits after hide", () => {
  const { show, hide, opener, view, panel, page, watching } = floating();
  show();
  opener.rect = box(400, 200, 100, 40);
  opener.dispatchEvent(new Event("scroll"));
  view.dispatchEvent(new Event("resize"));
  view.visualViewport.dispatchEvent(new Event("scroll"));
  assert.equal(page.waiting(), 1);
  page.frames(1);
  assert.equal(panel.style["top"], "244px");
  opener.dispatchEvent(new Event("scroll"));
  hide();
  opener.rect = box(0, 0, 100, 40);
  page.frames(2);
  opener.dispatchEvent(new Event("scroll"));
  assert.equal(panel.style["top"], "244px");
  assert.equal(page.waiting(), 0);
  assert.equal(watching.size, 0);
});

test("it draws only when something about the place changed", () => {
  const { show, update, size, places } = floating();
  show();
  update();
  assert.equal(places.length, 1);
  size.height = "90px";
  update();
  assert.equal(places.at(-1)!.height, 90);
});

test("a panel or an opener without a size never becomes a number that is none", () => {
  const { show, update, size, places } = floating();
  Object.assign(size, { drawn: false, width: "auto", height: "auto" });
  show();
  assert.deepEqual(places, []);
  Object.assign(size, { drawn: true, width: "0px", height: "0px" });
  update();
  assert.deepEqual(places.at(-1), { side: "below", align: "start", width: 0.02, height: 0, joint: 0.02 });
});

test("the panel is told when its opener goes out of sight, not when it never was in sight", () => {
  const { show, panel, opener, sight } = floating();
  let told = 0;
  panel.addEventListener(ADRIFT, () => told++);
  show();
  sight(false);
  assert.equal(told, 0);
  sight(true);
  sight(false);
  assert.equal(told, 1);
  opener.isConnected = false;
  sight(false);
  assert.equal(told, 2);
});

test("a panel that was open before the piece was mounted is taken over", () => {
  const { show, panel, calls, places, watching } = floating();
  panel.shown = true;
  const leave = show();
  assert.deepEqual([calls, places.length, watching.size], [[], 1, 2]);
  leave();
  assert.equal(panel.shown, false);
});

test("destroy hides it, clears what was written on it, and a late show does nothing", () => {
  const { show, life, panel, watching } = floating();
  show();
  life.abort();
  assert.equal(panel.shown, false);
  assert.equal(watching.size, 0);
  assert.equal(panel.style["maxHeight"], undefined);
  show()();
  assert.equal(panel.shown, false);
});

test("the way up goes through slots and out of shadow trees", () => {
  const page = { name: "page" };
  const host = { name: "host", parentNode: page };
  const tree = { name: "tree", host };
  const slot = { name: "slot", parentNode: tree };
  const inner = { name: "inner", parentNode: host, assignedSlot: slot };
  assert.deepEqual(upward(inner as unknown as Node), [inner, slot, tree, host, page]);
  assert.deepEqual(upward(undefined), []);
});

test("its own width, the opener's, or at least the opener's, and never wider than the room", () => {
  const widths = (width: "own" | "opener" | "least-opener", own = "80px", window = 1000) => {
    const { show, panel, size, view } = floating({ width });
    size.width = own;
    view.visualViewport.width = window;
    show();
    return [panel.style["width"], panel.style["minWidth"]];
  };
  assert.deepEqual(widths("own"), ["80.02px", undefined]);
  assert.deepEqual(widths("least-opener"), ["80.02px", "100px"]);
  assert.deepEqual(widths("opener"), ["100px", undefined]);
  assert.deepEqual(widths("own", "700px", 400), ["384px", undefined]);
  assert.deepEqual(widths("least-opener", "700px", 90), ["74px", "74px"]);
});

test("the part that scrolls gets what is left beside the rest, keeps its place, and another piece's list is left alone", () => {
  const { show, life, panel, size } = floating({ height: 120 });
  const list = (around: object) => {
    const style = { removeProperty: (name: string) => void (name === "max-height" && (style.maxHeight = "")), maxHeight: "" };
    return { style, closest: () => around, scrollHeight: 500, clientHeight: 100, offsetHeight: 100, scrollTop: 40 };
  };
  const other = list({});
  const own = list(panel);
  panel.lists = [other, own];
  // measuring its own width, the browser may pull the list back
  Object.defineProperty(panel.style, "inset", { set: () => void (own.scrollTop = 0), configurable: true });
  size.height = "130px"; // 30 of it around the list
  show();
  assert.equal(own.style.maxHeight, "90px");
  assert.equal(own.scrollTop, 40);
  assert.deepEqual([other.style.maxHeight, panel.style["maxHeight"]], ["", undefined]);
  other.style.maxHeight = "77px"; // by its own piece
  life.abort();
  assert.deepEqual([own.style.maxHeight, other.style.maxHeight], ["", "77px"]);
});

test("the window that is seen decides, also when it has moved over the page", () => {
  const { show, view, panel, places } = floating();
  Object.assign(view.visualViewport, { offsetLeft: 420, offsetTop: 250, width: 400, height: 220 });
  show();
  assert.equal(panel.style["left"], "428px");
  assert.equal(places[0]!.side, "below");
});

test("a zoom around it is taken out of what is written, in a browser that names it and in one that does not", () => {
  for (const named of [true, false]) {
    const { show, panel, size, places } = floating({ width: "opener" });
    if (named) Object.assign(panel, { currentCSSZoom: 2 });
    else size.zoom = "2";
    show();
    assert.deepEqual([panel.style["left"], panel.style["top"], panel.style["width"]], ["200px", "174px", "50px"]);
    assert.equal(places[0]!.joint, 25);
  }
});

test("shown again, it is drawn again, also in the same place", () => {
  const { show, hide, places } = floating();
  show();
  hide();
  show();
  assert.equal(places.length, 2);
});
