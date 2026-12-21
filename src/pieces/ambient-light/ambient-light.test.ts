import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { asRoot, openPage, type FakeElement } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { looks } from "../../tokens/looks.ts";
import { mount } from "./ambient-light.ts";
import { contrast, DARK_LIGHT, GLOW_MOST, glowFor, halves, hex, LIGHT_LIGHT, over, parseColor, pick, POOLS, TEXT_CONTRAST, textFor, toOklch, type Rgb } from "./color.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";

const LIBRARY = { ground: "light-dark(#f8f8f8, #0d0d0e)", bone: "light-dark(#111113, #f4f4f5)" };
const SITE = "https://xprmts.test";

/** A picture of one color with a patch of another: `share` of its pixels are the patch. Transparent pixels where asked. */
function pixels(base: Rgb, patch: Rgb, share: number, clear = 0): Uint8ClampedArray {
  const data = new Uint8ClampedArray(32 * 32 * 4);
  for (let i = 0; i < 32 * 32; i++) {
    const color = i < 32 * 32 * share ? patch : base;
    data.set([...color, i >= 32 * 32 * (1 - clear) ? 0 : 255], i * 4);
  }
  return data;
}

interface Options {
  readonly attributes?: Record<string, string>;
  /** What the picture is: its pixels, where it comes from, whether it is there yet. Without one there is no picture. */
  readonly picture?: { readonly data?: Uint8ClampedArray; readonly src?: string; readonly complete?: boolean; readonly crossOrigin?: string; readonly fails?: boolean };
  readonly seen?: boolean;
  readonly ground?: string;
  /** The lights are in the markup; without them the script makes its own. */
  readonly lights?: boolean;
}

/** Runs `run` and counts every timer it asks for, also in what it promised, until that is done. */
async function countingAll(timers: { asked: number }, run: () => Promise<void>): Promise<void> {
  const real = { setTimeout: globalThis.setTimeout, setInterval: globalThis.setInterval };
  Object.assign(globalThis, {
    setTimeout: (...args: Parameters<typeof setTimeout>) => (timers.asked++, real.setTimeout(...args)),
    setInterval: (...args: Parameters<typeof setInterval>) => (timers.asked++, real.setInterval(...args)),
  });
  try {
    await run();
  } finally {
    Object.assign(globalThis, real);
  }
}
function counting<T>(timers: { asked: number }, run: () => T): T {
  let made!: T;
  void countingAll(timers, async () => void (made = run()));
  return made;
}

/** A page with what the light asks of a browser: a picture, a canvas to read it on, the page's tokens and a screen to be seen on. */
/** What was promised is carried on: the end of a change. */
const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

async function ambient({ attributes = {}, picture, seen = true, ground = LIBRARY.ground, lights = true }: Options = {}) {
  const page = openPage();
  const root = page.add({ class: "xpui-ambient-light", "data-xpui": "ambient-light", ...attributes });
  const win = root.ownerDocument.defaultView as unknown as Record<string, unknown> & { matchMedia(query: string): EventTarget & { matches: boolean } };
  const doc = root.ownerDocument as unknown as Record<string, unknown>;
  const motionQuery = win.matchMedia("(prefers-reduced-motion: reduce)");
  const forced = Object.assign(new EventTarget(), { matches: false });
  const tokens: Record<string, string> = { "--xpui-ground": ground, "--xpui-bone": LIBRARY.bone };
  const read: string[] = [];
  const drawn: unknown[] = [];
  const timers = { asked: 0 };
  let see: (entries: { isIntersecting: boolean }[]) => void = () => {};
  const watching = { on: false };

  /** Every transition that runs, and how to end them. */
  const running: { readonly end: () => void }[] = [];
  const transitions = (element: FakeElement) => () => {
    if (!root.hasAttribute("data-xpui-relight")) return [];
    let end!: () => void;
    const finished = new Promise<void>((done) => (end = done));
    running.push({ end });
    return [{ finished, element }];
  };

  const element = (attributes: Record<string, string> = {}, parent: FakeElement = root): FakeElement => {
    const made = page.add(attributes, parent);
    return Object.assign(made, {
      toggleAttribute: (name: string, on: boolean) => (on ? made.setAttribute(name, "") : made.removeAttribute(name), on),
      remove: () => void (made.parent = undefined),
      getAnimations: transitions(made),
      get className() {
        return made.getAttribute("class") ?? "";
      },
      set className(name: string) {
        made.setAttribute("class", name);
      },
    });
  };

  const glows = lights && attributes["data-xpui-paints"] !== "none" ? [element({ class: "xpui-ambient-light__glow", "data-xpui-pair": "" }), element({ class: "xpui-ambient-light__glow", "data-xpui-pair": "" })] : [];
  const made: FakeElement[] = [];
  const image = picture
    ? Object.assign(element({ src: picture.src ?? `${SITE}/work.png`, alt: "A work" }), {
        complete: picture.complete ?? true,
        naturalWidth: picture.complete === false ? 0 : 160,
        crossOrigin: picture.crossOrigin ?? null,
        data: picture.data ?? pixels([36, 26, 21], [180, 83, 42], 0.6),
        fails: picture.fails ?? false,
      })
    : undefined;
  for (const name of ["src", "currentSrc"]) if (image) Object.defineProperty(image, name, { get: () => image.getAttribute("src"), enumerable: false });
  const caption = element({ class: "xpui-ambient-light__name" });
  Object.assign(caption, { textContent: "Torn paper, rust" });

  Object.assign(root, {
    toggleAttribute: (name: string, on: boolean) => (on ? root.setAttribute(name, "") : root.removeAttribute(name), on),
    getAnimations: transitions(root),
    querySelector: (selector: string) => (selector.startsWith("img") ? (image ?? null) : selector === ".xpui-ambient-light__name" ? caption : null),
    querySelectorAll: (selector: string) => (selector === ":scope > .xpui-ambient-light__glow" ? [...glows] : []),
    prepend: (light: FakeElement) => void made.push(light),
  });

  /**
   * A canvas that reads the picture's pixels and paints one pixel of a named color. A picture that went to another site taints
   * it, as in a browser: it draws, and from then on it refuses to be read, whatever is drawn on it after.
   */
  const canvas = () => {
    let pixel: Rgb | undefined;
    let painted: Uint8ClampedArray | undefined;
    let tainted = false;
    const context = {
      fillStyle: "",
      clearRect() {},
      fillRect() {
        pixel = parseColor(context.fillStyle) ?? ({ rebeccapurple: [102, 51, 153] } as Record<string, Rgb>)[context.fillStyle];
      },
      drawImage(from: { data: Uint8ClampedArray; fails: boolean }) {
        drawn.push(from);
        tainted ||= from.fails;
        painted = from.data;
      },
      getImageData(_x: number, _y: number, width: number) {
        if (tainted) throw new DOMException("The canvas has been tainted by cross-origin data.", "SecurityError");
        if (width === 1) return { data: pixel ? new Uint8ClampedArray([...pixel, 255]) : new Uint8ClampedArray(4) };
        return { data: painted! };
      },
    };
    return { width: 0, height: 0, getContext: () => context };
  };

  Object.assign(doc, {
    baseURI: `${SITE}/page`,
    visibilityState: "visible",
    createElement: (tag: string) => (tag === "canvas" ? canvas() : element()),
  });
  Object.assign(win, {
    matchMedia: (name: string) => (name.startsWith("(prefers-reduced-motion") ? motionQuery : name.startsWith("(forced-colors") ? forced : Object.assign(new EventTarget(), { matches: false })),
    getComputedStyle: () => ({
      getPropertyValue: (name: string) => (read.push(name), tokens[name] ?? ""),
      opacity: "",
    }),
    location: { origin: SITE },
    IntersectionObserver: class {
      constructor(tell: typeof see) {
        see = tell;
      }
      observe = (): void => void (watching.on = true);
      disconnect = (): void => void (watching.on = false);
    },
  });
  const copy = counting(timers, () => mount(asRoot(root)));
  if (seen) counting(timers, () => see([{ isIntersecting: true }]));
  await settle();

  const half = (on: FakeElement, which: "light" | "dark"): string | undefined => on.style.properties.get(`--xpui-pair-${which}`);
  return {
    page, root, copy, glows, made, image, caption, forced, tokens, read, drawn, timers, watching,
    see: async (isIntersecting: boolean): Promise<void> => {
      see([{ isIntersecting }]);
      await settle();
    },
    /** The picture says it has loaded. */
    load: async (): Promise<void> => {
      image!.dispatchEvent(new Event("load"));
      await settle();
    },
    /** The text color for each ground, as the page gets it. */
    text: () => ({ light: half(root, "light"), dark: half(root, "dark") }),
    /** Which lights are on, and the color each holds. */
    lit: () => [...glows, ...made].map((one) => (one.hasAttribute("data-xpui-on") ? `${half(one, "light")}|${half(one, "dark")}` : "off")),
    moving: (): boolean => root.hasAttribute("data-xpui-relight"),
    /** The change's transitions end, as they do after the ambient time. */
    finish: async (): Promise<void> => {
      for (const one of running.splice(0)) one.end();
      await settle();
    },
    /** The picture changes to another one and loads. */
    change: async (src: string, data: Uint8ClampedArray): Promise<void> => {
      image!.setAttribute("src", src);
      Object.assign(image!, { data });
      image!.dispatchEvent(new Event("load"));
      await settle();
    },
  };
}

const RUST: Rgb = [180, 83, 42];
const MOSS: Rgb = [95, 125, 58];
const GROUNDS = { light: parseColor("#f8f8f8")!, dark: parseColor("#0d0d0e")! };
const INK = { light: parseColor("#111113")!, dark: parseColor("#f4f4f5")! };
const hueGap = (one: Rgb, other: Rgb): number => {
  const gap = Math.abs(toOklch(one).h - toOklch(other).h) % 360;
  return Math.min(gap, 360 - gap);
};

// ---------- the color: picked, clamped, contrast kept ----------

test("the color is the work's own: its strongest family of color, not its average, and its average where it has none", () => {
  const rust = pick(pixels([36, 26, 21], RUST, 0.4))!;
  assert.ok(hueGap(rust, RUST) < 4, `rust stays rust: ${hex(rust)}`);
  const moss = pick(pixels([23, 31, 26], MOSS, 0.3))!;
  assert.ok(hueGap(moss, MOSS) < 4, `moss stays moss: ${hex(moss)}`);
  // two colors: the one with more of the work wins, though the other is brighter
  const both = new Uint8ClampedArray([...pixels([200, 40, 40], [40, 120, 200], 0.65)]);
  assert.ok(hueGap(pick(both)!, [40, 120, 200]) < 4);
  // a gray work gives its gray: no color is made up
  const gray = pick(pixels([90, 90, 90], [160, 160, 160], 0.5))!;
  assert.ok(toOklch(gray).c < 0.01 && gray[0] > 90 && gray[0] < 160, hex(gray));
  // what is transparent is not the work, and nothing at all is no color
  assert.ok(hueGap(pick(pixels(RUST, [40, 120, 200], 0, 0.7))!, RUST) < 4);
  assert.equal(pick(pixels(RUST, RUST, 0, 1)), undefined);
  assert.equal(pick(new Uint8ClampedArray(0)), undefined);
});

test("a color is read in every way a page writes one, and light-dark() gives its two halves", () => {
  assert.deepEqual(parseColor("#7a5c3e"), [122, 92, 62]);
  assert.deepEqual(parseColor("#7A5C3E80"), [122, 92, 62]);
  assert.deepEqual(parseColor("#abc"), [170, 187, 204]);
  assert.deepEqual(parseColor("rgb(1, 2, 3)"), [1, 2, 3]);
  assert.deepEqual(parseColor("rgb(1 2 3 / 0.5)"), [1, 2, 3]);
  for (const bad of ["", "red", "#12", "rgb(300, 0, 0)", "var(--x)"]) assert.equal(parseColor(bad), undefined, bad);
  assert.deepEqual(halves("light-dark(#f8f8f8, #0d0d0e)"), ["#f8f8f8", "#0d0d0e"]);
  assert.deepEqual(halves(" light-dark(rgb(1, 2, 3), rgb(4 5 6 / 0.5)) "), ["rgb(1, 2, 3)", "rgb(4 5 6 / 0.5)"]);
  assert.deepEqual(halves("#0d0d0e"), ["#0d0d0e", "#0d0d0e"]);
});

/** Every color of a grid through sRGB, and the colors that make a clamp work hardest. */
const sweep = (): Rgb[] => {
  const steps = [0, 36, 73, 109, 146, 182, 219, 255];
  const grid = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => [r, g, b] as Rgb)));
  return [...grid, [252, 234, 23], [0, 0, 255], [255, 0, 0], [128, 128, 128], [119, 119, 119], [122, 92, 62]];
};

test("text in the work's color keeps 4.5 to 1 on both grounds of every look, also where the light is strongest, or the ink stands", () => {
  const grounds = Object.entries(looks).flatMap(([name, look]) => halves(look.tokens.ground).map((one, i) => [`${name} ${i ? "dark" : "light"}`, parseColor(one)!] as const));
  assert.ok(grounds.length >= 2 && grounds.every(([, ground]) => ground), "every look's ground is read");
  let lowest = Infinity;
  let inked = 0;
  for (const [name, ground] of grounds) {
    for (const work of sweep()) {
      const text = textFor(work, ground);
      if (!text) {
        inked++;
        continue;
      }
      const glow = glowFor(work, ground);
      const strongest = over(glow.color, GLOW_MOST * glow.strength, ground);
      const worst = Math.min(contrast(text, ground), contrast(text, strongest));
      lowest = Math.min(lowest, worst);
      assert.ok(worst >= TEXT_CONTRAST, `${hex(work)} on ${name}: ${worst.toFixed(2)}`);
      assert.ok(toOklch(text).c >= 0.02, "a text color is a color, not a gray");
    }
  }
  assert.ok(lowest < 4.7, `the clamp moves no further than it has to (lowest ${lowest.toFixed(2)})`);
  assert.ok(inked < sweep().length * grounds.length * 0.2, `most works keep a color of their own (${inked} gave the ink)`);
  // a color that already reads is left as it is
  assert.deepEqual(textFor([112, 84, 56], GROUNDS.light), [112, 84, 56]);
  // a gray work, or one whose only readable shade is gray, gives the house ink
  for (const gray of [[128, 128, 128], [255, 255, 255], [0, 0, 0]] as Rgb[]) assert.equal(textFor(gray, GROUNDS.dark), undefined, hex(gray));
});

test("the light is never raw: held lightness and capped color in the dark, a pale tint on the light ground; the ink still reads on it", () => {
  for (const work of sweep()) {
    const dark = glowFor(work, GROUNDS.dark);
    const { l, c } = toOklch(dark.color);
    assert.ok(l >= DARK_LIGHT.least - 0.005 && l <= DARK_LIGHT.most + 0.005 && c <= DARK_LIGHT.chroma + 0.005 && dark.strength === 1, `${hex(work)} in the dark: L ${l.toFixed(3)} C ${c.toFixed(3)}`);
    const light = glowFor(work, GROUNDS.light);
    assert.ok(toOklch(light.color).l >= LIGHT_LIGHT.least - 0.005 && toOklch(light.color).c <= LIGHT_LIGHT.chroma + 0.005, `${hex(work)} on light`);
    assert.equal(light.strength, LIGHT_LIGHT.strength);
    // the house ink over the strongest light
    for (const side of ["light", "dark"] as const) {
      const glow = side === "dark" ? dark : light;
      const behind = over(glow.color, GLOW_MOST * glow.strength, GROUNDS[side]);
      assert.ok(contrast(INK[side], behind) >= 7, `ink on ${side} over ${hex(work)}'s light: ${contrast(INK[side], behind).toFixed(2)}`);
    }
  }
});

test("a quiet color is seen as a pool of its own color on both grounds, as clearly as a red; its text still reads 4.5 to 1", () => {
  // the card's moss work, as the light reads it, and the warm, cool and near-accent works the QA pages use
  const works: Record<string, Rgb> = { moss: MOSS, warm: RUST, cool: [47, 127, 120], "near accent": [43, 69, 232] };
  for (const side of ["light", "dark"] as const) {
    const ground = GROUNDS[side];
    const floor = side === "dark" ? DARK_LIGHT.floor : LIGHT_LIGHT.floor;
    const moss = glowFor(MOSS, ground);
    assert.ok(toOklch(moss.color).c >= floor - 0.005, `moss light on ${side}: C ${toOklch(moss.color).c.toFixed(3)}, floor ${floor}`);
    // where the card's pool is strongest, the moss shows as a color: at least the chroma the red had there before the floors
    // (0.014 on the light ground, 0.047 on the dark), with room to spare
    const pool = over(moss.color, POOLS.card[0] * moss.strength, ground);
    assert.ok(toOklch(pool).c >= (side === "dark" ? 0.055 : 0.04), `moss pool on ${side}: ${pool.join(",")} C ${toOklch(pool).c.toFixed(4)}`);
    for (const [name, work] of Object.entries(works)) {
      const text = textFor(work, ground);
      assert.ok(text, `${name} keeps a color of its own on ${side}`);
      const glow = glowFor(work, ground);
      const strongest = over(glow.color, GLOW_MOST * glow.strength, ground);
      for (const back of [ground, strongest]) assert.ok(contrast(text, back) >= TEXT_CONTRAST, `${name} text on ${side}: ${contrast(text, back).toFixed(2)}`);
      assert.ok(contrast(INK[side], strongest) >= TEXT_CONTRAST, `house ink on ${name}'s pool, ${side}`);
    }
  }
  // a gray work gets no floor: its light stays gray, no color is made up
  for (const side of ["light", "dark"] as const) assert.ok(toOklch(glowFor([128, 128, 128], GROUNDS[side]).color).c < 0.005, side);
});

test("every caption keeps 4.6 to 1, a margin over 4.5, on the ground and on its strongest pool, at the extremes of color", () => {
  const extremes: Record<string, Rgb> = {
    warm: RUST,
    cool: [47, 127, 120],
    moss: MOSS,
    "near accent": [43, 69, 232],
    yellow: [252, 234, 23],
    cyan: [0, 255, 255],
    magenta: [255, 0, 255],
    "near white": [250, 248, 240],
    "near black": [12, 10, 14],
    grey: [128, 128, 128],
  };
  for (const side of ["light", "dark"] as const) {
    const ground = GROUNDS[side];
    for (const [name, work] of Object.entries(extremes)) {
      // the caption is the work's color, or the house ink where none reads
      const caption = textFor(work, ground) ?? INK[side];
      const glow = glowFor(work, ground);
      const strongest = over(glow.color, GLOW_MOST * glow.strength, ground);
      for (const [where, back] of [["ground", ground], ["strongest pool", strongest]] as const) {
        assert.ok(contrast(caption, back) >= 4.6, `${name} on ${side}, ${where}: ${hex(caption)} ${contrast(caption, back).toFixed(3)}`);
      }
    }
  }
});

test("the stylesheet's light is no stronger than what the text was clamped against, and its change runs on the ambient time", () => {
  const css = readFileSync(new URL("./ambient-light.css", import.meta.url), "utf8");
  const strengths = [...css.matchAll(/var\(--xpui-pair, transparent\) (\d+)%/g)].map(([, n]) => Number(n) / 100);
  assert.deepEqual(strengths, [...POOLS.box, ...POOLS.card]);
  assert.match(css, /transition: --xpui-ambient var\(--xpui-time-ambient\) var\(--xpui-ease-cine\);/);
  assert.match(css, /transition: opacity var\(--xpui-time-ambient\) var\(--xpui-ease-cine\);/);
  // only while it changes: no transition at rest
  for (const [, selector] of css.matchAll(/([^{}]+)\{[^}]*transition:/g)) assert.match(selector!, /\[data-xpui-relight\]/);
  // no accent anywhere: the color is the work's
  assert.doesNotMatch(css, /accent/);
  assert.doesNotMatch(readFileSync(new URL("./ambient-light.ts", import.meta.url), "utf8"), /accent/);
  // forced colors: no light, and the screen's own text color
  assert.match(css, /@media \(forced-colors: active\), print \{\s*\.xpui-ambient-light__glow \{\s*display: none;/);
});

// ---------- the piece on a page ----------

test("a given color is there at once: no change to watch, the picture is never read, and both grounds get a readable color", async () => {
  const { copy, text, lit, moving, drawn, read } = await ambient({ attributes: { "data-xpui-ambient": "#705438" }, picture: {} });
  assert.equal(copy.state(), "lit");
  assert.equal(moving(), false, "no transition: it lands");
  assert.equal(drawn.length, 0, "no picture is read");
  assert.deepEqual(text(), { light: "#705438", dark: hex(textFor([112, 84, 56], GROUNDS.dark)!) });
  assert.deepEqual(lit().filter((one) => one !== "off").length, 1);
  assert.deepEqual([...new Set(read)].sort(), ["--xpui-bone", "--xpui-ground"], "it reads the ground and the ink, and nothing else of the page");
  // a named color, read by the browser on one pixel
  const named = await ambient({ attributes: { "data-xpui-ambient": "rebeccapurple" } });
  assert.equal(named.copy.colors()?.work, "#663399");
  // a color that is no color: the house ink
  assert.equal((await ambient({ attributes: { "data-xpui-ambient": "nonsense" } })).copy.state(), "ink");
});

test("a picture: the house ink until it is read, then one change, which ends; at rest nothing runs", async () => {
  const one = await ambient({ picture: {}, seen: false });
  assert.deepEqual([one.copy.state(), one.drawn.length, one.text().light, one.lit()], ["ink", 0, undefined, ["off", "off"]]);
  await countingAll(one.timers, async () => {
    await one.see(true);
    assert.equal(one.copy.state(), "lit");
    assert.equal(one.drawn.length, 1);
    assert.ok(hueGap(parseColor(one.copy.colors()!.work)!, RUST) < 4);
    assert.equal(one.moving(), true, "one change, over the ambient time");
    assert.equal(one.lit().filter((light) => light !== "off").length, 1);
    await one.finish();
    assert.equal(one.moving(), false, "and then no transition is left");
    await one.see(false);
    await one.see(true);
  });
  // at rest: no frame asked for, no timer from the first read on, the same picture not read again
  assert.deepEqual([one.page.waiting(), one.timers.asked, one.drawn.length], [0, 0, 1]);
  // contrast of what is shown, on both grounds
  for (const side of ["light", "dark"] as const) assert.ok(contrast(parseColor(one.text()[side]!)!, GROUNDS[side]) >= TEXT_CONTRAST);
});

test("the same colors again change nothing: read again, the same work in another size, the same color given twice", async () => {
  const one = await ambient({ picture: {} });
  await one.finish();
  const before = one.lit();
  one.copy.relight();
  await settle();
  assert.equal(one.drawn.length, 2, "it was read again");
  assert.deepEqual([one.moving(), one.lit()], [false, before], "and no light crossed: the same color would only dim halfway");
  await one.change(`${SITE}/work-800.png`, pixels([36, 26, 21], [180, 83, 42], 0.6));
  assert.deepEqual([one.moving(), one.lit()], [false, before], "the same work from srcset");

  const given = await ambient({ attributes: { "data-xpui-ambient": "#7a5c3e" } });
  const shown = given.lit();
  given.root.setAttribute("data-xpui-ambient", "#7a5c3e");
  given.root.setAttribute("data-xpui-ambient", "#7A5C3E");
  assert.deepEqual([given.moving(), given.lit()], [false, shown]);
  // in the middle of a change, the same color again leaves the change running
  const middle = await ambient({ picture: {} });
  middle.copy.relight();
  await settle();
  assert.equal(middle.moving(), true);
});

test("a canvas a picture tainted is let go: the next picture is read, and a given color in any CSS form never throws", async () => {
  const one = await ambient({ picture: { fails: true } });
  assert.equal(one.copy.state(), "ink", "a picture that went to another site on the way: ink, no error");
  await one.change(`${SITE}/next.png`, pixels([23, 31, 26], MOSS, 0.5));
  Object.assign(one.image!, { fails: false });
  await one.change(`${SITE}/next-again.png`, pixels([23, 31, 26], MOSS, 0.5));
  assert.equal(one.copy.state(), "lit", "a clean canvas for the next picture");

  const given = await ambient({ picture: { fails: true } });
  assert.doesNotThrow(() => given.root.setAttribute("data-xpui-ambient", "rebeccapurple"));
  assert.equal(given.copy.colors()?.work, "#663399", "read on a fresh canvas");
});

test("a picture that is still loading is read when it has loaded; a later picture lights it once more, the lights crossing", async () => {
  const { copy, image, drawn, lit, moving, finish, change, load } = await ambient({ picture: { complete: false } });
  assert.deepEqual([copy.state(), drawn.length], ["ink", 0]);
  Object.assign(image!, { complete: true, naturalWidth: 160 });
  await load();
  assert.equal(copy.state(), "lit");
  await finish();
  const first = lit();
  await change(`${SITE}/other.png`, pixels([23, 31, 26], MOSS, 0.5));
  assert.equal(moving(), true);
  const second = lit();
  assert.ok(hueGap(parseColor(copy.colors()!.work)!, MOSS) < 4);
  assert.equal(second.filter((one) => one !== "off").length, 1, "one light on");
  assert.notDeepEqual(second.indexOf("off"), first.indexOf("off"), "the other light: the two cross");
  // the same picture loading again is not read again
  await load();
  assert.equal(drawn.length, 2);
});

test("less movement, from the system, html.still or around the piece: every change lands at once", async () => {
  for (const ask of ["system", "still", "attribute"]) {
    const one = await ambient({ picture: {}, seen: false });
    if (ask === "system") one.page.prefersReduced(true);
    else if (ask === "still") one.page.html.classList.toggle("still", true);
    else one.root.setAttribute("data-xpui-motion", "reduced");
    await one.see(true);
    assert.deepEqual([one.copy.state(), one.moving()], ["lit", false], ask);
    await one.change(`${SITE}/other.png`, pixels([23, 31, 26], MOSS, 0.5));
    assert.equal(one.moving(), false, ask);
  }
  // asked for in the middle of a change: it lands there
  const middle = await ambient({ picture: {} });
  assert.equal(middle.moving(), true);
  middle.page.prefersReduced(true);
  assert.equal(middle.moving(), false);
});

test("off the screen it costs nothing: no picture is read, and a change there lands at once, with nothing to watch", async () => {
  const { copy, drawn, see, change, moving, root, watching } = await ambient({ picture: {}, seen: false });
  assert.equal(watching.on, true);
  await change(`${SITE}/other.png`, pixels([23, 31, 26], MOSS, 0.5));
  assert.deepEqual([copy.state(), drawn.length], ["ink", 0], "loading off screen reads nothing");
  await see(true);
  assert.deepEqual([copy.state(), drawn.length], ["lit", 1]);
  await see(false);
  root.setAttribute("data-xpui-ambient", "#7a5c3e");
  assert.deepEqual([copy.colors()?.work, moving()], ["#7a5c3e", false], "a color given off screen lands");
});

test("a picture from another site is not read: the house ink, and nothing is thrown or written to the console", async () => {
  const other = await ambient({ picture: { src: "https://elsewhere.test/work.png" } });
  assert.deepEqual([other.copy.state(), other.drawn.length], ["ink", 0], "not even tried");
  const asked = await ambient({ picture: { src: "https://elsewhere.test/work.png", crossOrigin: "anonymous" } });
  assert.equal(asked.copy.state(), "lit", "a site that allows it with crossorigin is read");
  const refused = await ambient({ picture: { fails: true } });
  assert.deepEqual([refused.copy.state(), refused.drawn.length], ["ink", 1], "a canvas that refuses: the ink, and no error");
  const drawn = await ambient({ picture: { src: "data:image/svg+xml,%3Csvg%3E%3C/svg%3E" } });
  assert.equal(drawn.copy.state(), "lit", "a picture written into the page is its own");
});

test("a picture that fails to load, a given color taken away, and a look with other grounds", async () => {
  const failing = await ambient({ picture: {} });
  failing.image!.dispatchEvent(new Event("error"));
  assert.equal(failing.copy.state(), "ink");

  const given = await ambient({ attributes: { "data-xpui-ambient": "#7a5c3e" }, picture: {} });
  given.root.removeAttribute("data-xpui-ambient");
  await settle();
  assert.ok(hueGap(parseColor(given.copy.colors()!.work)!, RUST) < 4, "back to the picture's own color");
  assert.equal(given.lit().filter((one) => one !== "off").length, 1);

  const look = await ambient({ attributes: { "data-xpui-ambient": "#7a5c3e" } });
  const before = look.text();
  look.tokens["--xpui-ground"] = "light-dark(#f8f8f8, #6a6a6a)";
  look.page.html.setAttribute("data-xpui-look", "other");
  assert.notDeepEqual(look.text(), before, "clamped again for the new ground");
  assert.equal(look.moving(), false, "at once");
  assert.ok(contrast(parseColor(look.text().dark!)!, [106, 106, 106]) >= TEXT_CONTRAST || look.text().dark === "#f4f4f5");
});

test("forced colors: off, with nothing set, and back when they end", async () => {
  const { copy, forced, text, lit } = await ambient({ picture: {} });
  assert.equal(copy.state(), "lit");
  forced.matches = true;
  forced.dispatchEvent(new Event("change"));
  assert.deepEqual([copy.state(), text().light, text().dark, lit()], ["off", undefined, undefined, ["off", "off"]]);
  forced.matches = false;
  forced.dispatchEvent(new Event("change"));
  await settle();
  assert.equal(copy.state(), "lit");
  const fromStart = await ambient({ picture: {}, seen: false });
  fromStart.forced.matches = true;
  fromStart.forced.dispatchEvent(new Event("change"));
  await fromStart.see(true);
  assert.deepEqual([fromStart.copy.state(), fromStart.drawn.length], ["off", 0]);
});

test("the start page card: a pointer coming onto it brings the other work once; a finger does not; letting go puts the first back", async () => {
  const card = await ambient({
    attributes: { "data-xpui-paints": "card" },
    picture: { src: "data:image/svg+xml,rust" },
  });
  card.image!.setAttribute("data-xpui-ambient-other-src", "data:image/svg+xml,moss");
  card.image!.setAttribute("data-xpui-ambient-other-alt", "The moss one");
  card.caption.setAttribute("data-xpui-ambient-other-name", "Torn paper, moss");
  const enter = (pointerType: string): boolean => card.root.dispatchEvent(Object.assign(new Event("pointerenter"), { pointerType }));
  enter("touch");
  assert.equal(card.image!.getAttribute("src"), "data:image/svg+xml,rust");
  enter("mouse");
  assert.deepEqual([card.image!.getAttribute("src"), card.image!.getAttribute("alt"), (card.caption as unknown as { textContent: string }).textContent], ["data:image/svg+xml,moss", "The moss one", "Torn paper, moss"]);
  Object.assign(card.image!, { data: pixels([23, 31, 26], MOSS, 0.5) });
  await card.load();
  assert.ok(hueGap(parseColor(card.copy.colors()!.work)!, MOSS) < 4, "the light follows the work");
  card.copy.destroy();
  assert.deepEqual([card.image!.getAttribute("src"), (card.caption as unknown as { textContent: string }).textContent], ["data:image/svg+xml,rust", "Torn paper, rust"]);
  // anywhere but the card, nothing swaps
  const box = await ambient({ picture: {} });
  box.root.dispatchEvent(Object.assign(new Event("pointerenter"), { pointerType: "mouse" }));
  box.copy.swap();
  assert.equal(box.image!.getAttribute("src"), `${SITE}/work.png`);
});

test("destroy leaves nothing: no color, no light, no attribute it added, no listener and no watcher", async () => {
  const one = await ambient({ picture: {}, lights: false });
  assert.equal(one.made.length, 2, "it makes its two lights where the markup has none");
  assert.equal(one.root.hasAttribute("data-xpui-pair"), true);
  one.copy.destroy();
  assert.deepEqual([one.text().light, one.text().dark, one.moving(), one.root.hasAttribute("data-xpui-pair"), one.watching.on], [undefined, undefined, false, false, false]);
  assert.ok(one.made.every((light) => light.parent === undefined), "its own lights are gone");
  await one.change(`${SITE}/other.png`, pixels([23, 31, 26], MOSS, 0.5));
  one.root.setAttribute("data-xpui-ambient", "#7a5c3e");
  assert.deepEqual([one.copy.state(), one.drawn.length, one.text().light], ["ink", 1, undefined], "nothing hears anything after");
  await one.finish();
  assert.equal(one.root.hasAttribute("data-xpui-relight"), false, "a change that ends after it was let go writes nothing");

  // lights that came in the markup stay, switched off
  const marked = await ambient({ attributes: { "data-xpui-pair": "" }, picture: {} });
  marked.copy.destroy();
  assert.deepEqual(marked.lit(), ["off", "off"]);
  assert.ok(marked.glows.every((light) => light.style.properties.size === 0));
  assert.equal(marked.root.hasAttribute("data-xpui-pair"), true, "the markup's own attribute stays");
});

test("colors only: no lights are made, and the two colors are still set", async () => {
  const { made, text, copy } = await ambient({ attributes: { "data-xpui-paints": "none" }, picture: {}, lights: false });
  assert.deepEqual([made.length, copy.state()], [0, "lit"]);
  assert.ok(text().light && text().dark);
});

test("the markup: a work marked as the source, never dragged, with its words; the lights say nothing; colors only has none", () => {
  const box = render(piece, {}, "html");
  assert.match(box, /<div class="xpui-ambient-light" data-xpui="ambient-light" data-xpui-pair>/);
  assert.equal(box.match(/class="xpui-ambient-light__glow" data-xpui-pair aria-hidden="true"/g)?.length, 2);
  assert.match(box, /<img class="xpui-ambient-light__picture" data-xpui-ambient-source draggable="false" src="data:image\/svg\+xml,[^"]+" alt="A stand-in collage: torn rust and ochre paper on a dark sheet" width="160" height="200"/);
  assert.doesNotMatch(box, /data-xpui-ambient-other/);
  const none = render(piece, { paints: "none" }, "html");
  assert.doesNotMatch(none, /__glow/);
  assert.match(none, /data-xpui-paints="none"/);
  const card = render(piece, { paints: "card" }, "html");
  assert.match(card, /data-xpui-ambient-other-src="data:image\/svg\+xml,/);
  assert.match(card, /data-xpui-ambient-other-name="Torn paper, moss">Torn paper, rust</);
  // the demo has nothing to run: it plays nothing by itself
  assert.deepEqual([demo.play, demo.answer, demo.connect].map((part) => typeof part === "object" && "none" in part), [true, true, true]);
});
