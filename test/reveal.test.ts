import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { createReveal, phases } from "../src/behaviours/reveal.ts";
import { watchMotion } from "../src/core/runtime/motion.ts";
import { asRoot } from "./support/page.ts";
import { fakePage, type Item } from "./support/panels.ts";

test("the letters beside the caret go first, both ways, and all of them arrive", () => {
  for (const caret of [0, 3, 10]) for (const towards of ["letters", "dots"] as const) {
    const [from, to] = towards === "letters" ? [0, 1] : [1, 0];
    const at = (front: number): number[] => phases(10, caret, front, towards).map((one) => Number(one.toFixed(6)));
    assert.deepEqual([new Set(at(from)), new Set(at(to))], [new Set([from]), new Set([to])], `${caret}, ${towards}`);
    const half = at(0.5).map((one) => Math.abs(one - from));
    const far = half.map((_, i) => Math.abs(i + 0.5 - caret));
    for (const [i, one] of half.entries()) for (const [j, other] of half.entries()) if (far[i]! < far[j]!) assert.ok(one >= other, `${i} before ${j}`);
  }
  assert.deepEqual(phases(1, 1, 1, "letters"), [1]);
});

/** What was drawn in one frame: each text, and the middle of it. */
type Frame = { readonly text: string; readonly x: number }[];

/** What of it throws an error, or is another than in Chromium. */
interface Broken {
  on: boolean;
  measuring: boolean;
  /** It says how much room a sign takes and not how large it is, as Safari's engine does. */
  room?: boolean;
}

/** A canvas that writes down where the signs are. Every letter is 10 wide, and the dot as wide as the face has it. */
function canvas(made: object, bullet: number, frames: Frame[], broken: Broken, blades: number[]): void {
  let at = 0;
  let wider = 1;
  const fail = (): never => {
    throw new Error("no drawing today");
  };
  const width = (text: string): number => (text === "\u2022" ? bullet : 10 * text.length);
  const own: Record<string, unknown> = {
    measureText: (text: string) => broken.measuring ? fail() : ({ width: width(text), actualBoundingBoxAscent: 8, actualBoundingBoxDescent: broken.room ? 0 : -4, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width(text) }),
    createRadialGradient: () => ({ addColorStop() {} }),
    clearRect: () => {
      if (broken.on) fail();
      frames.push([]);
    },
    setTransform: (...to: number[]) => void ([wider, , , , at] = to as [number, number, number, number, number]),
    arc: () => void blades.push(wider),
    // one round dot of 4 pixels, its middle 6 above the line
    getImageData: (_x: number, _y: number, side: number) => !(side > 0) ? fail() : ({ data: Uint8ClampedArray.from({ length: 4 * side * side }, (_, i) => (i % 4 === 3 && Math.hypot((((i - 3) / 4) % side) + 0.5 - 13, Math.floor((i - 3) / 4 / side) + 0.5 - 18) < 2 ? 255 : 0)) }),
    fillText: (text: string, x: number) => void frames.at(-1)?.push({ text, x: Math.round((at + x + width(text) / 2) * 1000) / 1000 }),
  };
  own.canvas = made;
  const ink = new Proxy(own, { get: (from, key: string) => from[key] ?? (() => undefined) });
  Object.assign(made, { getContext: () => ink });
}

function open(value = "open-Sesame_42", { still = false, bullet = 10, isClosed = true, room = false, size = "16px" } = {}) {
  const page = fakePage();
  const [box] = page.read(`<span><input type="password"><button>Show</button></span>`) as [Item];
  page.body.append(box);
  if (still) box.setAttribute("data-xpui-motion", "reduced");
  const field = box.querySelector("input")!;
  const type = { fontSize: size, color: "black" }; // a browser names no size for a field that is on no page yet
  const view = page.window as unknown as { getComputedStyle(of: object): object };
  const { getComputedStyle } = view;
  view.getComputedStyle = (of) => ({ ...getComputedStyle(of), ...type });
  const told: unknown[] = [];
  Object.assign(view, { reportError: (error: unknown) => void told.push(error) });
  const frames: Frame[] = [];
  const broken: Broken = { on: false, measuring: false, room };
  const blades: number[] = [];
  const own = (box as unknown as HTMLElement).ownerDocument;
  const make = own.createElement.bind(own) as (name: string) => HTMLElement;
  Object.assign(own, {
    createElement(name: string) {
      const made = make(name);
      if (name === "canvas") canvas(made, bullet, frames, broken, blades);
      else if (isClosed) Object.assign(made, { attachShadow: () => ({ append() {} }) }); // what is in it belongs to no page
      return made;
    },
  });
  const chosen: unknown[] = [];
  Object.assign(field, { value, type: "password", selectionStart: 4, selectionEnd: 6, selectionDirection: "forward", scrollLeft: 0, clientWidth: 200, clientLeft: 1, clientTop: 1, setSelectionRange: (...its: unknown[]) => chosen.push(its) });
  const life = new AbortController();
  let moved = 0;
  const root = asRoot(box);
  const letters = createReveal({ root, motion: watchMotion(root, life.signal), signal: life.signal }, field as never, () => void moved++);
  return {
    page, box, field, letters, chosen, frames, broken, blades, told,
    sized: (fontSize: string): void => void (type.fontSize = fontSize),
    style: (name: string): string => (field as unknown as HTMLElement).style.getPropertyValue(name),
    type: (): string => (field as unknown as HTMLInputElement).type,
    moved: () => moved,
    end: () => life.abort(),
    /** The drawing is the one thing beside the field and its button. */
    drawn: (): number => box.nodes.length - 2,
  };
}

test("a drawing stands above the field only while the letters change, and no reader hears it", () => {
  const its = open();
  its.field.focus();
  its.letters.set(true);
  assert.deepEqual([its.type(), its.drawn(), its.letters.shown], ["text", 1, true]);
  assert.deepEqual(its.chosen, [[4, 6, "forward"]], "what was marked is still marked");
  assert.equal((its.box.nodes[1] as Item).getAttribute("aria-hidden"), "true");
  assert.equal((its.box.nodes[1] as unknown as HTMLElement).style.letterSpacing, "0", "a page that spaces its letters does not move these");
  its.page.frames(10);
  assert.ok(its.moved() >= 10, "whatever follows the caret hears of every frame");
  its.page.frames(200);
  assert.deepEqual([its.drawn(), its.page.waiting()], [0, 0]);
});

test("pressed again in the middle it turns round, and nothing is drawn twice", () => {
  const its = open();
  for (const on of [true, false, true, false]) {
    its.letters.set(on);
    its.page.frames(6);
    assert.deepEqual([its.type(), its.drawn()], [on ? "text" : "password", 1]);
  }
  its.page.frames(200);
  assert.deepEqual([its.type(), its.drawn(), its.page.waiting()], ["password", 0, 0]);
});

test("typing, scrolling, the form that goes and the end of the piece all finish it at once", () => {
  const ways: Readonly<Record<string, (its: ReturnType<typeof open>) => void>> = {
    input: ({ field }) => void field.dispatchEvent(new Event("input")),
    scroll: ({ field }) => void (Object.assign(field, { scrollLeft: 30 }), field.dispatchEvent(new Event("scroll"))),
    submit: ({ letters }) => letters.set(false, "at once"),
    // the movement is over, and the letters are the field's own again. Hiding them then is up to the piece, and tested there
    "nobody sees the page": ({ page }) => void (Object.assign(page.document, { hidden: true }), page.document.dispatchEvent(new Event("visibilitychange"))),
    end: ({ end }) => end(),
  };
  for (const [name, go] of Object.entries(ways)) {
    const its = open();
    its.letters.set(true);
    its.page.frames(5);
    go(its);
    assert.deepEqual([its.drawn(), its.type()], [0, name === "submit" ? "password" : "text"], name);
    its.page.frames(200);
    assert.equal(its.page.waiting(), 0, name);
  }
});

test("less movement, an empty field, letters of another script and a browser without closed trees change at once", () => {
  for (const its of [open("open", { still: true }), open(""), open("שלום"), open("open", { isClosed: false })]) {
    its.letters.set(true);
    assert.deepEqual([its.type(), its.drawn()], ["text", 0]);
    its.letters.set(false);
    assert.deepEqual([its.type(), its.drawn()], ["password", 0]);
  }
});

test("no sign moves sideways, in any frame, both ways, also where the dot of the face is wider than its letters", () => {
  for (const bullet of [10, 14, 6]) {
    const its = open("oHxo0H", { bullet });
    for (const on of [true, false]) {
      its.letters.set(on);
      its.page.frames(200);
    }
    assert.ok(its.frames.length > 20);
    const first = its.frames[0]!.map(({ x }) => x);
    assert.equal(first.length, 6);
    assert.deepEqual(first.slice(1).map((x, i) => Math.round(x - first[i]!)), [10, 10, 10, 10, 10]);
    for (const frame of its.frames) for (const { text, x } of frame) assert.ok(first.some((place) => Math.abs(place - x) < 0.01), `${text} at ${x}, with a dot of ${bullet}`);
  }
});

test("a dot of another width gets the room of a letter, and only as long as there are dots", () => {
  const its = open("open", { bullet: 14 });
  assert.deepEqual([its.style("letter-spacing"), its.style("text-indent")], ["-4px", "-2px"]);
  its.letters.set(true);
  assert.deepEqual([its.style("letter-spacing"), its.style("text-indent")], ["", ""]);
  its.letters.set(false, "at once");
  assert.equal(its.style("letter-spacing"), "-4px");
  its.end();
  assert.deepEqual([its.style("letter-spacing"), its.style("text-indent")], ["", ""]);
  assert.equal(open("open").style("letter-spacing"), "", "ours is as wide as a letter by itself");
});

test("a dot that begins to stand up is as large as the dot it was, also where the browser only says how much room it takes", () => {
  for (const room of [false, true]) {
    const its = open("oHxo0H", { room });
    its.letters.set(true);
    its.page.frames(200);
    const first = its.blades.find((wide) => Number.isFinite(wide) && wide < 12)!;
    assert.deepEqual(its.told, []);
    assert.ok(Math.abs(first - (room ? 2 : 5)) < 0.3, `half as wide as ${first}, and it says ${room ? "its room" : "its size"}`);
  }
});

test("a field whose letters have no size yet just changes, without an error, and is put right when somebody comes to it", () => {
  for (const room of [false, true]) for (const size of ["", "0px"]) {
    const its = open("open", { bullet: 14, room, size });
    const says = `size "${size}", ${room}`;
    assert.deepEqual([its.style("letter-spacing"), its.style("text-indent")], ["", ""], says);
    for (const [on, type] of [[true, "text"], [false, "password"]] as const) {
      its.letters.set(on);
      assert.deepEqual([its.type(), its.drawn(), its.style("-webkit-text-fill-color"), its.told], [type, 0, "", []], says);
    }
    its.sized("16px");
    its.field.focus();
    assert.deepEqual([its.style("letter-spacing"), its.told], ["-4px", []], says);
    its.letters.set(true);
    assert.equal(its.drawn(), 1, says);
  }
});

test("a long one that is scrolled keeps its movement: a field that comes back to its place was not scrolled by anybody", () => {
  const its = open("open-Sesame_42");
  Object.assign(its.field, { scrollLeft: 50 });
  its.letters.set(true);
  its.page.frames(3);
  its.field.dispatchEvent(new Event("scroll"));
  assert.equal(its.drawn(), 1);
});

test("when drawing fails, at the start or halfway, Hide hides all the same, and the next press works", () => {
  for (const when of ["start", "halfway"]) {
    const its = open();
    const told: unknown[] = [];
    Object.assign(its.page.body.ownerDocument.defaultView!, { reportError: (error: unknown) => void told.push(error) });
    its.letters.set(true);
    its.page.frames(200);
    if (when === "halfway") its.letters.set(false);
    its.broken.on = true;
    if (when === "start") its.letters.set(false);
    its.page.frames(5);
    assert.deepEqual([its.type(), its.drawn(), its.style("-webkit-text-fill-color"), told.length], ["password", 0, "", 1], when);
    its.broken.on = false;
    its.letters.set(true);
    assert.deepEqual([its.type(), its.drawn()], ["text", 1], when);
    its.page.frames(200);
    assert.deepEqual([its.drawn(), its.page.waiting()], [0, 0], when);
  }
});

test("where nothing can be measured, the field still shows and hides", () => {
  const its = open();
  const told: unknown[] = [];
  Object.assign(its.page.body.ownerDocument.defaultView!, { reportError: (error: unknown) => void told.push(error) });
  its.broken.measuring = true;
  for (const [on, type] of [[true, "text"], [false, "password"]] as const) {
    its.letters.set(on);
    assert.deepEqual([its.type(), its.drawn(), its.style("-webkit-text-fill-color")], [type, 0, ""]);
  }
  assert.ok(told.length > 0, "and the page hears why");
});

/** One thing that goes wrong once the drawing stands there, and how it is right again. */
const LATER: Readonly<Record<string, (its: ReturnType<typeof open>, fail: () => never) => () => void>> = {
  "the marked letters can't be set": ({ field }, fail) => {
    const { setSelectionRange } = field as unknown as HTMLInputElement;
    Object.assign(field, { setSelectionRange: fail });
    return () => void Object.assign(field, { setSelectionRange });
  },
  "no frame can be asked for": (_, fail) => {
    const { requestAnimationFrame } = globalThis;
    globalThis.requestAnimationFrame = fail;
    return () => void (globalThis.requestAnimationFrame = requestAnimationFrame);
  },
  "the page's speed can't be read": ({ page, box, type }, fail) => {
    const view = page.window as unknown as { getComputedStyle(of: unknown): object };
    const { getComputedStyle } = view;
    view.getComputedStyle = (of) => (of === box && type() === "password" ? fail() : getComputedStyle(of));
    return () => void Object.assign(view, { getComputedStyle });
  },
};

test("whatever fails after the drawing has begun, Hide hides, the page hears of it, and the next press works", () => {
  for (const [name, go] of Object.entries(LATER)) for (const deaf of [false, true]) {
    const its = open();
    const told: unknown[] = [];
    Object.assign(its.page.window, {
      reportError(error: unknown) {
        told.push([error instanceof Error && error.message, its.type(), its.drawn()]);
        if (deaf) throw new Error("and it can't be told either");
      },
    });
    its.field.focus();
    its.letters.set(true);
    its.page.frames(200);
    const repair = go(its, () => {
      throw new Error("not today");
    });
    its.letters.set(false);
    repair();
    assert.deepEqual([its.type(), its.drawn(), its.style("-webkit-text-fill-color"), its.letters.shown], ["password", 0, "", false], name);
    assert.deepEqual(told, [["not today", "password", 0]], `${name}: hidden first, and then told`);
    its.letters.set(true);
    assert.deepEqual([its.type(), its.drawn()], ["text", 1], name);
    its.page.frames(200);
    assert.deepEqual([its.drawn(), its.page.waiting()], [0, 0], name);
  }
});

test("if the very first picture of a Hide fails, the page hears of it only when the letters are hidden", () => {
  const its = open();
  const told: unknown[] = [];
  Object.assign(its.page.window, { reportError: (error: Error) => void told.push([error.message, its.type(), its.drawn()]) });
  its.letters.set(true);
  its.page.frames(200);
  its.broken.on = true;
  its.letters.set(false);
  assert.deepEqual(told, [["no drawing today", "password", 0]]);
});

test("where a page's own timer fails, nothing of the drawing stays, and the field still shows and hides", () => {
  const { setTimeout: real } = globalThis;
  for (const when of ["start", "halfway"]) {
    const its = open();
    const told: unknown[] = [];
    Object.assign(its.page.window, { reportError: (error: Error) => void told.push([error.message, its.type(), its.drawn()]) });
    its.letters.set(true);
    its.page.frames(200);
    if (when === "halfway") its.letters.set(false);
    try {
      Object.assign(globalThis, {
        setTimeout() {
          throw new Error("no timer today");
        },
      });
      if (when === "start") its.letters.set(false);
      its.page.frames(1);
    } finally {
      globalThis.setTimeout = real;
    }
    assert.deepEqual([its.type(), its.drawn(), its.style("-webkit-text-fill-color"), told], ["password", 0, "", [["no timer today", "password", 0]]], when);
    its.page.frames(200);
    its.letters.set(true);
    assert.deepEqual([its.type(), its.drawn()], ["text", 1], when);
  }
});

test("where the frames stop coming halfway, the drawing goes by itself", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const its = open();
  its.letters.set(true);
  its.page.frames(200);
  its.letters.set(false);
  for (let i = 0; i < 5; i++) {
    mock.timers.tick(900);
    its.page.frames(1);
  }
  assert.equal(its.drawn(), 1, "as long as they come, however slowly, it stays");
  mock.timers.tick(1000);
  assert.deepEqual([its.type(), its.drawn(), its.style("-webkit-text-fill-color")], ["password", 0, ""]);
  mock.timers.reset();
});

test("the letters are drawn and never set into the page", () => {
  const its = open("open-Sesame_42");
  its.letters.set(true);
  its.page.frames(8);
  assert.ok(its.frames.at(-1)!.some(({ text }) => text !== "\u2022"), "letters are to be seen");
  assert.doesNotMatch(JSON.stringify(its.box.nodes.map((node) => (node as Item).textContent)), /Ses|ame/);
});

test("a field that goes elsewhere or out of sight, or whose letters a script changes, takes the drawing along in the next frame, both ways", () => {
  const ways: Readonly<Record<string, (its: ReturnType<typeof open>) => void>> = {
    "the field goes": ({ field }) => field.remove(),
    "all of it goes": ({ box }) => box.remove(),
    "only the field goes elsewhere": ({ page, field }) => page.body.append(field),
    "only the field goes out of sight": ({ field }) => field.setAttribute("hidden", ""),
    "what is around it goes out of sight": ({ box }) => box.setAttribute("hidden", ""),
    "a script empties it": ({ field }) => void (field.value = ""),
    "a script writes something else": ({ field }) => void (field.value = "other-Sesame_7"),
  };
  for (const [name, go] of Object.entries(ways)) for (const on of [true, false]) {
    const its = open();
    const made: HTMLCanvasElement[] = [];
    const own = its.page.body.ownerDocument as unknown as Document;
    const make = own.createElement.bind(own) as (name: string) => HTMLElement;
    Object.assign(own, { createElement: (kind: string) => (kind === "canvas" ? (made.push(make(kind) as HTMLCanvasElement), made.at(-1)) : make(kind)) });
    if (!on) its.letters.set(true, "at once");
    made.length = 0;
    its.letters.set(on);
    its.page.frames(5);
    const above = its.box.nodes.find((node) => (node as Item).getAttribute("aria-hidden") === "true") as Item;
    assert.ok(above, "it moves");
    const drawn = its.frames.length;
    go(its);
    its.page.frames(1);
    assert.deepEqual([above.parentNode, its.frames.length, made[0]!.width, its.style("-webkit-text-fill-color"), its.type()], [null, drawn, 0, "", on ? "text" : "password"], `${name}, ${on}`);
    its.page.frames(200);
    assert.deepEqual([its.page.waiting(), its.told], [0, []], name);
  }
});

test("the password is left in no place where a browser keeps the last text it has searched", () => {
  const last = RegExp as unknown as { readonly input: string };
  for (const width of [0, 100]) {
    const its = open("open-Sesame_42");
    its.field.box = { ...its.field.box, width };
    /a/.test("a");
    its.letters.set(true);
    assert.doesNotMatch(last.input, /Sesame/, `${width} wide`);
  }
});

test("where the marked letters can't be read, Hide hides all the same, and the page hears why", () => {
  for (const how of ["letter by letter", "at once"] as const) {
    const its = open();
    const told: unknown[] = [];
    Object.assign(its.page.window, { reportError: (error: Error) => void told.push([error.message, its.type(), its.drawn()]) });
    its.field.focus();
    its.letters.set(true);
    its.page.frames(200);
    Object.defineProperty(its.field, "selectionStart", {
      get() {
        throw new Error("not today");
      },
    });
    its.letters.set(false, how);
    assert.deepEqual([its.type(), its.drawn(), its.letters.shown, its.style("-webkit-text-fill-color")], ["password", 0, false, ""], how);
    assert.ok(told.length > 0);
    for (const one of told) assert.deepEqual(one, ["not today", "password", 0], "hidden first, and then told");
  }
});
