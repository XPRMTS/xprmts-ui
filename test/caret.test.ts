import assert from "node:assert/strict";
import { test } from "node:test";
import { attachCaret } from "../src/behaviours/caret.ts";
import { createSwelling } from "../src/behaviours/caret-picture.ts";
import { caretPlace } from "../src/behaviours/caret-place.ts";
import { along, coverage, lengthOf, pointAt, swellingPatch, thicknessOf, type Edge, type Swelling } from "../src/behaviours/caret-shape.ts";
import { watchMotion } from "../src/core/runtime/motion.ts";
import { asRoot } from "./support/page.ts";
import { fakePage, type Item } from "./support/panels.ts";

const edges: Edge[] = [0, 12, 20, 24].map((radius) => ({ width: 320, height: 48, radius }));
const hairline = { inside: 1, outside: 0 };
const caretAt = (edge: Edge, x: number, up = 1): Swelling => ({ from: along(edge, x) - 6, to: along(edge, x) + 6, up });
/** What a patch gives the pixel at this place of the field. The picture is a ring larger. */
const shareAt = (patch: ReturnType<typeof swellingPatch>, x: number, y: number): number => (patch && x + 3 >= patch.left && x + 3 < patch.left + patch.width && y + 3 < patch.height ? patch.shares[(y + 3) * patch.width + x + 3 - patch.left]! : 0);

test("a place on the edge stands over the x it was asked for, also in a round corner", () => {
  for (const edge of edges) {
    for (const x of [0, 5, 18, 100, 160, 250, 302, 320]) assert.ok(Math.abs(pointAt(edge, along(edge, x), 0)[0] - x) < 1e-9, `${x} at corner ${edge.radius}`);
    assert.ok(Math.abs(pointAt(edge, lengthOf(edge), 0)[1] - 24) < 1e-9);
  }
});

test("every pixel gets exactly the share of it that a shape covers", () => {
  const shares = coverage([[0.5, 0.25], [3, 0.25], [3, 2], [0.5, 2]], 4, 2);
  assert.deepEqual([...shares].map((share) => Number(share.toFixed(5))), [0.375, 0.75, 0.75, 0, 0.5, 1, 1, 0]);
});

test("the outer side of the edge is left as the browser shows it, at every corner, while the marker goes past", () => {
  for (const edge of edges) {
    for (let x = 0; x <= 320; x += 8) {
      for (const up of [0.3, 1]) {
        const patch = swellingPatch(edge, caretAt(edge, x, up), hairline, 1)!;
        const { radius } = edge;
        patch.shares.forEach((share, i) => {
          const [px, py] = [(i % patch.width) + patch.left - 3 + 0.5, Math.floor(i / patch.width) - 3 + 0.5];
          const across = Math.max(0, radius - px, px - 320 + radius);
          const down = Math.max(0, radius - py);
          const isOutside = px < 0 || py < 0 || px > 320 || (across > 0 && down > 0 && Math.hypot(across, down) > radius + 0.71);
          if (isOutside) assert.ok(share < 1e-4, `${share} at ${px} ${py}, corner ${radius}, caret over ${x}`);
        });
      }
    }
  }
});

test("on the straight edge it is one curve: deepest at the caret, and running out without a step", () => {
  const patch = swellingPatch(edges[1]!, caretAt(edges[1]!, 160), hairline, 1);
  const deep = Array.from({ length: 80 }, (_, i) => Array.from({ length: 7 }, (_, y) => shareAt(patch, 120 + i, y + 1)).reduce((sum, share) => sum + share, 0));
  assert.ok(Math.abs(deep[40]! - 4) < 0.02 && Math.max(...deep) < 4);
  assert.ok(deep.every((its, i) => Math.abs(its - deep[79 - i]!) < 1e-3), "the same on both sides");
  assert.ok(deep.slice(1, 40).every((its, i) => its >= deep[i]! && its - deep[i]! < 0.3), "it only grows, and never by more than a third of a pixel");
  assert.equal(deep[0], 0);
});

test("near a round corner it reaches at most halfway round it, and ends before a square one", () => {
  const starts = edges.map((edge) => thicknessOf(edge, caretAt(edge, 18)).start);
  assert.ok(starts[0]! >= 24, "the square one begins 24 px from the middle of the side");
  edges.slice(1).forEach((edge, i) => assert.ok(starts[i + 1]! >= edge.height / 2 - edge.radius + (Math.PI / 4) * edge.radius - 1e-9, `corner ${edge.radius}`));
});

/** The form field: 400 by 48, corner 12, the caret of an empty field 18 px in (padding and hairline). */
const field: Edge = { width: 400, height: 48, radius: 12 };
/** How many pixels a patch adds inside the hairline, in each column of the field. */
const depths = (patch: ReturnType<typeof swellingPatch>, from: number, to: number): number[] => Array.from({ length: to - from }, (_, i) => Array.from({ length: 23 }, (_, y) => shareAt(patch, from + i, y + 1)).reduce((sum, share) => sum + share, 0));

test("in an empty field the marker is one drop at the caret, and the corner stays the field's own: no lump in it, no neck before the caret", () => {
  const { start, end, at } = thicknessOf(field, caretAt(field, 18));
  const middle = along(field, 18);
  assert.ok(Math.abs(middle - start - (end - middle)) < 1.5, `as long on both sides: ${(middle - start).toFixed(1)} and ${(end - middle).toFixed(1)}`);
  const cornerEnd = field.height / 2 - field.radius + (Math.PI / 2) * field.radius;
  assert.ok(at(cornerEnd) <= 0.65 * at(middle), `where the corner ends it is ${(at(cornerEnd) / at(middle)).toFixed(2)} of its depth at the caret`);
  // from the side over the corner to the caret, what it adds below the edge's inner side only grows: one curve, not a lump in the corner, a neck, and then the drop
  const { radius } = field;
  const inner = (x: number): number => (x < radius ? radius - Math.sqrt((radius - 1) ** 2 - Math.min((radius - 1) ** 2, (radius - x) ** 2)) : 1);
  const added: number[] = [];
  for (let way = start; way <= middle; way += 0.25) {
    const [x, y] = pointAt(field, way, 1 + at(way));
    if (x >= 1) added.push(y - inner(x));
  }
  assert.ok(added.slice(1).every((its, i) => its >= added[i]! - 1e-3), added.map((d) => d.toFixed(2)).join(" "));
  assert.ok(Math.max(...depths(swellingPatch(field, caretAt(field, 18), hairline, 1), 0, 4)) < 0.05, "nothing in the first 4 px of the corner");
});

test("further from the corner it is the same drop as ever, so typing moves it as before; and from there to the corner it shrinks without a jump", () => {
  for (const x of [80, 160, 320]) {
    const { start, end, at } = thicknessOf(field, caretAt(field, x));
    const middle = along(field, x);
    assert.ok(Math.abs(middle - start - 24) < 1e-9 && Math.abs(end - middle - 24) < 1e-9 && Math.abs(at(middle) - 4) < 1e-9, `caret over ${x}`);
  }
  let before: number | undefined;
  for (let x = 18; x <= 60; x += 0.25) {
    const { at } = thicknessOf(field, caretAt(field, x));
    const now = at(along(field, x));
    if (before !== undefined) assert.ok(now >= before && now - before < 0.1, `deepest point at ${x}: ${now}`);
    before = now;
  }
});

test("from the corner to the straight part, letter by letter, nothing in it jumps", () => {
  for (const edge of edges) {
    let before: Float64Array | undefined;
    for (let x = 14; x < 80; x += 0.5) {
      const { at } = thicknessOf(edge, caretAt(edge, x));
      const now = Float64Array.from({ length: 200 }, (_, way) => at(way));
      if (before) assert.ok(now.every((its, i) => Math.abs(its - before![i]!) < 0.3), `corner ${edge.radius}, ${x}`);
      before = now;
    }
  }
});

test("over marked text it reaches from one end to the other, and lies thinner", () => {
  const { at, start, end } = thicknessOf(edges[1]!, { from: 100, to: 300, up: 1 });
  assert.ok(at(200) < 3 && at(200) > 1.5 && Math.abs(at(120) - at(200)) < 0.1 && start < 100 && end > 300);
});

test("where letters come close to the edge, as in a scrolled text area, it lies flatter, and never outside the edge over the ring", () => {
  for (const share of [0, 0.3, 0.7, 1]) {
    const patch = swellingPatch(edges[1]!, caretAt(edges[1]!, 160), hairline, share);
    for (const x of [130, 150, 160, 170, 190]) for (const y of [-3, -2, -1]) assert.equal(shareAt(patch, x, y), 0, `share ${share}, ${x} ${y}`);
    const deep = depths(patch, 160, 161)[0]!;
    assert.ok(Math.abs(deep - 4 * share) < 0.05, `share ${share}: ${deep.toFixed(2)} px deep`);
  }
});

test("gone, nothing is left of it", () => assert.equal(swellingPatch(edges[1]!, caretAt(edges[1]!, 160, 0), hairline, 1), undefined));

test("a field that loses focus before its first frame leaves no canvas overflow", () => {
  const sizes: Map<string, string>[] = [];
  const createElement = () => {
    const styles = new Map<string, string>();
    sizes.push(styles);
    return Object.assign(new EventTarget(), { style: { setProperty: styles.set.bind(styles) } });
  };
  const host = Object.assign(new EventTarget(), { ownerDocument: { defaultView: {}, createElement } });
  createSwelling(host as unknown as HTMLElement, { append() {} } as unknown as ShadowRoot, new AbortController().signal);
  assert.deepEqual(sizes.map(s => [s.get("width"), s.get("height")]), [["0px", "0px"], ["0px", "0px"]]);
});

test("when the edge has come to another colour, slowly or at once, the marker is drawn again in it, and otherwise not", () => {
  let color = "rgb(255, 0, 0)";
  const drawn: string[] = [];
  const frames: (() => void)[] = [];
  const pen = { fillStyle: "", clearRect() {}, fillRect() {}, getImageData: () => ({ data: [1, 2, 3, 255] }), createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(4 * width * height) }), putImageData: () => void drawn.push(color) };
  const canvases: EventTarget[] = [];
  const view = { devicePixelRatio: 1, getComputedStyle: () => ({ color, borderTopColor: "white" }), requestAnimationFrame: (then: () => void) => void frames.push(then) };
  const createElement = (): EventTarget => {
    const made = Object.assign(new EventTarget(), { style: { setProperty() {} }, getContext: () => pen });
    canvases.push(made);
    return made;
  };
  const host = Object.assign(new EventTarget(), { ownerDocument: { defaultView: view, createElement } });
  const swelling = createSwelling(host as unknown as HTMLElement, { append() {} } as unknown as ShadowRoot, new AbortController().signal);
  swelling.lay(edges[1]!, hairline, { left: 0, top: 0, right: 320, bottom: 48, width: 320 } as DOMRect);
  swelling.draw(caretAt(edges[1]!, 160), [1, 1]);
  const ends = (of: EventTarget): void => {
    of.dispatchEvent(new Event("transitionend"));
    frames.splice(0).forEach((then) => then());
  };
  drawn.length = 0;
  ends(host);
  assert.deepEqual(drawn, [], "the colour is the same");
  for (const [of, next] of [[canvases[0]!, "rgb(0, 0, 9)"], [host, "rgb(0, 0, 255)"]] as const) {
    color = next;
    ends(of);
    assert.deepEqual(drawn.splice(0), [next, next], "above and below, once");
  }
});

/** The least of a page that measuring needs. It notes everything that is written into it. */
function secretField(type: string, value: string, fixed = false) {
  const written: string[] = [];
  const asked: string[] = [];
  const style = new Proxy({ ...(fixed ? { fontFamily: "Test, monospace", textAlign: type === "text" ? "right" : "left" } : {}), getPropertyValue: () => "" } as Record<string, unknown>, { get: (has, name) => has[name as string] ?? "0px" });
  const node = () => ({
    style: { setProperty() {} }, firstChild: {}, append() {}, remove() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 1 }), offsetWidth: 300, offsetHeight: 1,
    set textContent(text: string) { written.push(text); },
    set value(text: string) { written.push(text); },
    get scrollWidth() { return written.at(-1)!.length * 10 + 3; },
    getContext: () => ({ measureText: (text: string) => (asked.push(text), { width: text.length * 10 }) }),
  });
  const range = { setStart() {}, setEnd() {}, getClientRects: () => [{ left: 30, top: 0 }] };
  const field = {
    type, value, autocomplete: "current-password", localName: "input", selectionStart: 3, selectionEnd: 3, scrollLeft: 0, scrollTop: 0, clientWidth: 300, scrollHeight: 0, clientHeight: 0, offsetWidth: 300, offsetHeight: 48,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 48 }),
    ownerDocument: { defaultView: { getComputedStyle: () => style }, createElement: node, createRange: () => range },
  };
  return { field, written, asked, find: () => caretPlace(field as unknown as HTMLInputElement)({ append() {} } as unknown as ShadowRoot) };
}

test("the letters of a password are never written into the page, hidden or shown", () => {
  const hidden = secretField("password", "harbour");
  assert.equal(hidden.find()?.from, 30);
  assert.deepEqual(hidden.written, ["0".repeat(16), "0".repeat(272)]);
  const shown = secretField("text", "harbour");
  assert.equal(shown.find()?.from, 30);
  assert.deepEqual([shown.written, shown.asked], [[], ["har", "har"]]);
  const once = secretField("password", "harbour"); // shown before it was ever measured, and without a word in `autocomplete`
  const place = caretPlace(once.field as unknown as HTMLInputElement);
  Object.assign(once.field, { type: "text", autocomplete: "off" });
  place({ append() {} } as unknown as ShadowRoot);
  assert.deepEqual([once.written, once.asked], [[], ["har", "har"]]);
});

test("a fixed-width password uses its own font metrics and never copies the secret", () => {
  const hidden = secretField("password", "x".repeat(23), true);
  Object.assign(hidden.field, { selectionStart: 23, selectionEnd: 23 });
  assert.equal(hidden.find()?.from, 69); // the ruler is 300 pixels for 100 cells
  assert.deepEqual(hidden.written, []);
  assert.deepEqual(hidden.asked, []);
});

test("a right-aligned keypad anchors the last digit and selection to the right padding", () => {
  const pad = secretField("text", "435344", true);
  Object.assign(pad.field, { inputMode: "numeric", autocomplete: "off", selectionStart: 4, selectionEnd: 6 });
  assert.deepEqual(pad.find(), { from: 294, to: 300, above: Infinity, below: Infinity });
});

test("an input that reports its editor width does not lose its padding twice", () => {
  const masked = secretField("password", "a".repeat(21));
  const style = masked.field.ownerDocument.defaultView.getComputedStyle();
  Object.assign(style, { width: "288px", boxSizing: "border-box", paddingLeft: "13px", paddingRight: "76px", borderLeftWidth: "1px", borderRightWidth: "1px" });
  Object.assign(masked.field, { clientWidth: 197, offsetWidth: 288, selectionStart: 21, selectionEnd: 21, scrollLeft: 14 });
  assert.equal(masked.find()?.from, 210);
  masked.field.clientWidth = 286;
  assert.equal(masked.find()?.from, 210);
});

test("native mask width sets the edge even when a mirror reports a different width", () => {
  const masked = secretField("password", "a".repeat(24));
  Object.assign(masked.field, { clientWidth: 240, selectionStart: 24, selectionEnd: 24, scrollLeft: 94 });
  assert.equal(masked.find()?.from, 239);
  Object.assign(masked.field, { clientWidth: 140, selectionStart: 11, selectionEnd: 13, scrollLeft: 93 });
  assert.deepEqual(masked.find(), { from: 17, to: 37, above: Infinity, below: Infinity });
});

test("a browser that doesn't say where the caret is gets no guess", () => {
  const { field, find, written } = secretField("email", "anna@example.com");
  Object.assign(field, { selectionStart: null, selectionEnd: null });
  assert.equal(find(), undefined);
  assert.deepEqual(written, []);
});

test("one letter sets off several events, and is measured once; another place of the caret is measured at once", () => {
  const page = fakePage();
  const [box] = page.read(`<span><input type="text"></span>`) as [Item];
  page.body.append(box);
  const field = box.querySelector("input")!;
  Object.assign(field, { type: "text", value: "har", selectionStart: 3, selectionEnd: 3, scrollLeft: 0, scrollTop: 0, clientWidth: 300, autocomplete: "", readOnly: false });
  let measured = 0;
  const own = page.document as unknown as Document;
  const make = own.createElement.bind(own) as (name: string) => HTMLElement;
  Object.assign(own, {
    createElement: (name: string) => Object.assign(make(name), { attachShadow: () => ({ append() {} }) }),
    createRange: () => (measured++, { setStart() {}, setEnd() {}, getClientRects: () => [{ left: 30, top: 0 }] }),
  });
  Object.assign(page.window, { requestAnimationFrame, MutationObserver, getComputedStyle: () => ({ borderTopLeftRadius: "12px", getPropertyValue: () => "" }) });
  const life = new AbortController();
  const root = asRoot(box);
  const { measure } = attachCaret({ root, motion: watchMotion(root, life.signal), signal: life.signal }, field as never);
  field.focus();
  page.frames(200);
  const type = (value: string): void => {
    Object.assign(field, { value, selectionStart: value.length, selectionEnd: value.length });
    field.dispatchEvent(new Event("input"));
    for (const on of [page.document, field]) on.dispatchEvent(new Event("selectionchange"));
  };
  const count = (go: () => void): number => {
    const before = measured;
    go();
    return measured - before;
  };
  assert.equal(count(() => type("harb")), 1, "one letter");
  assert.equal(count(() => type("harbo")), 1, "a second one before the next frame");
  assert.equal(count(() => measure()), 1, "whoever asks for it gets it");
  page.frames(1);
  assert.equal(count(() => field.dispatchEvent(new Event("selectionchange"))), 1, "in the next frame it looks again");
  page.frames(200);
  assert.equal(page.waiting(), 0);
  life.abort();
});

test("the caret is found from the mirror's own corner: a field that stands inside its box, on one line or wrapped, is measured as one at the box's edge", () => {
  // the mirror is laid out in the box's corner (left 100) plus the padding (18). Each letter is 10 px wide, the caret is after three.
  const BOX = 100;
  const where = (fieldLeft: number, fieldTop: number): { from: number; to: number } => {
    const style = new Proxy({ getPropertyValue: () => "", paddingLeft: "18px", paddingRight: "18px", borderLeftWidth: "0px", direction: "ltr" } as Record<string, unknown>, { get: (has, name) => has[name as string] ?? "0px" });
    const room = { style: { setProperty() {} }, append() {}, remove() {}, getBoundingClientRect: () => ({ left: BOX + 18, top: 0, width: 264, height: 1 }), offsetWidth: 264, offsetHeight: 1 };
    const copy = { style: { setProperty() {} }, firstChild: {}, append() {}, remove() {}, set textContent(_: string) {} };
    const made = [copy, room];
    const range = { setStart() {}, setEnd() {}, getClientRects: () => [{ left: BOX + 18 + 30, top: 0 }], getBoundingClientRect: () => ({ left: BOX + 18 + 30, right: BOX + 18 + 30, top: 0 }) };
    const field = {
      type: "text", value: "collage", autocomplete: "off", localName: "input", selectionStart: 3, selectionEnd: 3, scrollLeft: 0, scrollTop: 0, clientWidth: 300, scrollHeight: 0, clientHeight: 0, offsetWidth: 300, offsetHeight: 48,
      getBoundingClientRect: () => ({ left: BOX + fieldLeft, top: fieldTop, width: 300, height: 48 }),
      ownerDocument: { defaultView: { getComputedStyle: () => style }, createElement: () => made.shift(), createRange: () => range },
    };
    const place = caretPlace(field as unknown as HTMLInputElement)({ append() {} } as unknown as ShadowRoot);
    return { from: place!.from, to: place!.to };
  };
  const [atEdge, sameRow, wrapped] = [where(0, 0), where(222, 0), where(7, 40)];
  assert.deepEqual(atEdge, { from: 48, to: 48 }, "the padding and three letters");
  assert.deepEqual(sameRow, atEdge, "after three tags on the row, the caret is still three letters in");
  assert.deepEqual(wrapped, atEdge, "wrapped under them, the same");
});

test("a password keeps one edge marker through reveal, hide and detach", () => {
  const page = fakePage();
  const [box] = page.read("<span><input></span>") as [Item];
  page.body.append(box);
  const field = box.querySelector("input")!;
  Object.assign(field, { type: "password", autocomplete: "current-password", value: "demo", selectionStart: 2, selectionEnd: 2, scrollLeft: 0, scrollTop: 0, clientWidth: 300 });
  const own = page.document as unknown as Document;
  const make = own.createElement.bind(own) as (name: string) => HTMLElement;
  Object.assign(own, {
    createElement: (name: string) => Object.assign(make(name), { attachShadow: () => ({ append() {} }), getContext: () => null }),
    createRange: () => ({ setStart() {}, setEnd() {}, getClientRects: () => [{ left: 20, top: 0 }] }),
  });
  Object.assign(page.window, { requestAnimationFrame, MutationObserver, getComputedStyle: () => ({ borderTopLeftRadius: "12px", getPropertyValue: () => "" }) });
  const life = new AbortController();
  const root = asRoot(box);
  const caret = attachCaret({ root, motion: watchMotion(root, life.signal), signal: life.signal }, field as never);
  field.focus();
  page.frames(200);
  const marker = box.querySelector(".xpui-caret");
  assert.ok(marker);
  for (const type of ["text", "password"]) {
    Object.assign(field, { type, autocomplete: "off" });
    caret.measure();
    page.frames(20);
    assert.equal(box.querySelector(".xpui-caret"), marker);
  }
  caret.detach();
  assert.equal(box.querySelector(".xpui-caret"), null);
  life.abort();
});
