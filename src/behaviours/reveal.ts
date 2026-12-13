import type { PieceContext } from "../core/runtime/index.ts";
import { springs } from "../tokens/motion.ts";
import { createSprings } from "./springs.ts";

/** How much of the whole way one letter takes. The rest is what they wait for each other. */
const EACH = 0.5;
/**
 * Only letters that stand one beside the other, from left to right. Anything else changes at once. Read sign by sign, because a
 * browser keeps the last text that a regular expression matched, in `RegExp.input`, for every script of the page.
 */
const isPlain = (text: string): boolean => text.length > 0 && text.length <= 80 && Array.from(text, (sign) => sign.codePointAt(0)!).every((code) => (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0x24f));

const clamp = (value: number): number => Math.min(1, Math.max(0, value));
const soft = (value: number): number => value * value * (3 - 2 * value);

/**
 * How far each of `count` letters is, from 0, a dot, to 1, the letter, when the whole is at `front`. The nearest to the caret
 * goes first, both ways. Sent back halfway, they go back the way they came.
 */
export function phases(count: number, caret: number, front: number, towards: "letters" | "dots"): number[] {
  const far = Array.from({ length: count }, (_, i) => Math.abs(i + 0.5 - caret));
  const [nearest, farthest] = [Math.min(...far), Math.max(...far)];
  const turn = (at: number): number => (farthest === nearest ? 0 : (at - nearest) / (farthest - nearest));
  return far.map((at) => {
    const gone = clamp(((towards === "letters" ? front : 1 - front) * (1 + EACH) - turn(at)) / EACH);
    return towards === "letters" ? gone : 1 - gone;
  });
}

/** One sign of the text: where its middle is as a dot and as a letter, from where the text begins, in pixels of the screen. */
interface Sign {
  readonly text: string;
  readonly wide: number;
  readonly dot: number;
  readonly letter: number;
}

interface Dot {
  readonly x: number;
  readonly y: number;
  readonly wide: number;
  readonly high: number;
}

interface Drawing {
  /** What was in the field when it was drawn. */
  readonly text: string;
  readonly canvas: HTMLCanvasElement;
  readonly signs: readonly Sign[];
  readonly caret: number;
  readonly towards: "letters" | "dots";
  /** How far the field was scrolled when it was drawn. */
  readonly scrolled: number;
  paint(ways: readonly number[]): void;
}

/** What Chromium and Safari put into a password field, taken from the field's own face. */
const BULLET = "\u2022";
/** Without a frame for this long the drawing goes, whatever keeps the frames away. */
const STUCK_MS = 1000;
/** Room around the text for the light of a blade. */
const AROUND = 14;

/**
 * Shows and hides what is in a password field, letter by letter from the caret: a dot stands up into a lit blade, and the blade
 * opens into the letter. The field is the browser's own and keeps its value and its caret. What moves is a drawing above it,
 * which is there for that half second. The letters are in no element and no attribute of it, and no screen reader hears it. A
 * script that listens in on every canvas of the page can hear them, as it can read the field's value. `moved` is called on
 * every frame of it, for whatever follows the caret.
 *
 * Set the field in a face in which every sign is equally wide, and nothing in it changes its place. It is one canvas in the
 * screen's own pixels and not a box for each letter, because browsers put boxes on whole pixels, and text not.
 */
export function createReveal({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">, field: HTMLInputElement, moved?: () => void) {
  const page = root.ownerDocument;
  const view = page.defaultView!;
  let shown = field.type === "text";
  let isMoving = false;
  let drawing: Drawing | undefined;
  let above: HTMLElement | undefined;
  let stuck: ReturnType<typeof setTimeout> | undefined;

  const moves = createSprings({ root, motion, signal }, { front: shown ? 1 : 0 }, ({ front }) => {
    if (!drawing) return;
    try {
      if (!isThere() || field.value !== drawing.text) return land(); // the field is gone, or a script has changed what is in it, and told nobody
      clearTimeout(stuck);
      stuck = setTimeout(land, STUCK_MS);
      drawing.paint(phases(drawing.signs.length, drawing.caret, front, drawing.towards));
      moved?.();
    } catch (error) {
      if (!isMoving) throw error; // the very first picture, in the middle of `set`: the page hears of it there, once the letters are hidden
      failed(error);
      return;
    }
    if (isMoving && front === (shown ? 1 : 0)) land();
  });

  /** The field is to be seen, beside its drawing. Asks for no layout, which would cost a little in every frame. */
  function isThere(): boolean {
    return field.isConnected && field.parentNode === above?.parentNode && field.checkVisibility?.({ visibilityProperty: true }) !== false;
  }

  /** No movement is worth letters that stay on the screen: the drawing goes, the field has the last word, and the page hears of it. */
  function failed(error: unknown): void {
    land();
    tell(error);
  }
  function tell(error: unknown): void {
    try {
      view.reportError?.(error);
    } catch {
      // a page may have put one of its own there, and no fault of that keeps letters on the screen
    }
  }

  function land(): void {
    clearTimeout(stuck);
    above?.remove();
    above = undefined;
    if (!drawing) return;
    drawing.canvas.width = 0; // empties it now, and not whenever the browser cleans up
    drawing = undefined;
    isMoving = false;
    field.style.removeProperty("-webkit-text-fill-color");
    moves.set({ front: shown ? 1 : 0 });
  }

  const pen = (): CanvasRenderingContext2D | null => page.createElement("canvas").getContext?.("2d") ?? null;
  /** The field's own type, `times` as large. */
  function take(type: CanvasRenderingContext2D, style: CSSStyleDeclaration, times: number): void {
    type.font = `${style.fontStyle} ${style.fontWeight} ${parseFloat(style.fontSize) * times}px ${style.fontFamily}`;
    type.fontKerning = "none";
    type.textRendering = "geometricPrecision"; // a letter may stand between two pixels, as it does in the field
  }

  /**
   * Where the dot of the field's face has its middle, from where it is set and above the line, and half its size. Nothing where
   * the letters have no size: a field that is not on the page yet has none, and a canvas would go on in a type of its own.
   */
  function dotOf(style: CSSStyleDeclaration, times: number): Dot | undefined {
    const em = parseFloat(style.fontSize) * times;
    const ruler = em > 0 ? pen() : null;
    if (!ruler) return undefined;
    take(ruler, style, times);
    const { width, actualBoundingBoxAscent: over, actualBoundingBoxDescent: under, actualBoundingBoxLeft: before, actualBoundingBoxRight: behind } = ruler.measureText(BULLET);
    if (under < 0) return { x: (behind - before) / 2, y: (over - under) / 2, wide: (before + behind) / 2, high: (over + under) / 2 };
    // Safari's engine names the room a sign takes, down to the line, and not the dot itself. So one dot is set where nobody sees it, and its pixels are counted
    const side = Math.ceil(2 * em);
    Object.assign(ruler.canvas, { width: side, height: side });
    take(ruler, style, times);
    ruler.fillText(BULLET, em / 2, 1.5 * em);
    const { data } = ruler.getImageData(0, 0, side, side);
    let [all, x, y] = [0, 0, 0];
    for (let i = 0; i < side * side; i++) {
      const covered = data[4 * i + 3]! / 255;
      all += covered;
      x += covered * ((i % side) + 0.5);
      y += covered * (Math.floor(i / side) + 0.5);
    }
    const half = Math.sqrt(all / Math.PI);
    return all > 0 ? { x: x / all - em / 2, y: 1.5 * em - y / all, wide: half, high: half } : { x: width / 2, y: 0.375 * em, wide: 0.125 * em, high: 0.125 * em }; // a browser that lets nobody read gets the size ours has
  }

  /**
   * A dot takes as much room as a letter. Ours does by itself. One that a system brings along for a face without any may be wider, and
   * then every sign behind the first would stand elsewhere as soon as they are shown.
   */
  function align(): void {
    try {
      level();
    } catch (error) {
      failed(error); // then only the dots may stand a little elsewhere
    }
  }
  function level(): void {
    for (const name of ["letter-spacing", "text-indent"]) field.style.removeProperty(name);
    const ruler = shown ? null : pen();
    if (!ruler) return;
    const style = view.getComputedStyle(field);
    if (!(parseFloat(style.fontSize) > 0)) return field.addEventListener("focus", align, { signal, once: true }); // by then it has a size
    take(ruler, style, 1);
    const letter = ruler.measureText("0").width;
    const less = letter - ruler.measureText(BULLET).width;
    const dot = Math.abs(less) > 0.02 && dotOf(style, 1);
    if (!dot) return;
    field.style.setProperty("letter-spacing", `${(parseFloat(style.letterSpacing) || 0) + less}px`);
    field.style.setProperty("text-indent", `${letter / 2 - dot.x}px`); // what is to be seen of it in the middle
  }

  function start(): void {
    const text = field.value;
    if (motion.reduced || page.hidden || field.offsetWidth === 0 || !isPlain(text)) return;
    const canvas = page.createElement("canvas");
    const ink = canvas.getContext?.("2d");
    const host = page.createElement("span");
    if (!ink || !host.attachShadow) return;
    const spaced = field.style.getPropertyValue("letter-spacing");
    field.style.removeProperty("letter-spacing"); // the letters have none of what is there for the dots
    const style = view.getComputedStyle(field);
    const between = parseFloat(style.letterSpacing) || 0;
    if (spaced) field.style.setProperty("letter-spacing", spaced);
    const px = (name: "Left" | "Right" | "Top" | "Bottom"): number => (parseFloat(style[`padding${name}`]) || 0) + (parseFloat(style[`border${name}Width`]) || 0);

    host.setAttribute("aria-hidden", "true");
    // a canvas takes the spacing of the page around it into its own type: only what the field has counts, and that is in `between`
    Object.assign(host.style, { position: "absolute", left: "0", top: "0", pointerEvents: "none", letterSpacing: "0", wordSpacing: "0", fontFeatureSettings: style.fontFeatureSettings, textTransform: "none" });
    // beside it an empty field of the same kind, gone again at once: only the browser knows on which pixel it sets its signs
    const [row, twin, foot] = [page.createElement("span"), page.createElement("input"), page.createElement("span")];
    Object.assign(row.style, { position: "absolute", left: "0", top: "0", display: "flex", alignItems: "baseline", visibility: "hidden" });
    // a line stands elsewhere in a field that is as high as its least height than in one whose height is set
    const isLeast = field.computedStyleMap?.().get("height")?.toString() === "auto";
    const is = field.getBoundingClientRect();
    const scale = is.width / field.offsetWidth || 1;
    Object.assign(twin.style, { boxSizing: "border-box", margin: "0", appearance: "none", borderStyle: "solid", [isLeast ? "minHeight" : "height"]: `${is.height / scale}px` });
    for (const name of ["fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"] as const) twin.style[name] = style[name];
    row.append(twin, foot);
    // closed, so that a script that goes through the page to record it does not come upon the canvas
    host.attachShadow({ mode: "closed" }).append(canvas, row);
    field.after(host);
    above = host;

    // in pixels of the screen from here on. The canvas begins on a whole one, and the text in it wherever the field has it
    const from = host.getBoundingClientRect();
    const screen = view.devicePixelRatio || 1;
    const times = scale * screen;
    const wide = is.width * screen - (px("Left") + px("Right")) * times;
    const high = is.height * screen - (px("Top") + px("Bottom")) * times;
    const [left, top] = [is.left * screen + px("Left") * times, is.top * screen + px("Top") * times];
    const [startX, startY] = [Math.floor(left - AROUND * times), Math.floor(top - AROUND * times)];
    canvas.width = Math.ceil(wide + 2 * AROUND * times) + 1;
    canvas.height = Math.ceil(high + 2 * AROUND * times) + 1;
    Object.assign(canvas.style, {
      position: "absolute",
      left: `${(startX / screen - from.left) / scale}px`,
      top: `${(startY / screen - from.top) / scale}px`,
      width: `${canvas.width / times}px`,
      height: `${canvas.height / times}px`,
    });

    take(ink, style, times);
    const em = parseFloat(style.fontSize) * times;
    const step = ink.measureText("0").width + between * times;
    const bullet = ink.measureText(BULLET).width;
    let at = 0;
    const signs = Array.from(text, (sign, i): Sign => {
      const width = ink.measureText(sign).width;
      const one = { text: sign, wide: width, dot: (i + 0.5) * step - (between * times) / 2, letter: at + width / 2 };
      at += width + between * times;
      return one;
    });
    const x = left - startX - field.scrollLeft * times + (style.direction === "rtl" ? wide - at : 0);
    const foots = (): number => Math.round((is.top + foot.getBoundingClientRect().bottom - twin.getBoundingClientRect().top) * screen) - startY;
    const line = foots();
    twin.value = BULLET; // a dot from another face can stand on a line of its own
    const dots = foots();
    row.remove();
    // the dot is drawn where the face has it, and as large. A blade stands in the middle of the capitals
    const dot = dotOf(style, times);
    if (!dot) return land();
    const [dotWide, dotHigh, dotAt] = [dot.wide, dot.high, dots - dot.y];
    const dotFrom = spaced ? -dot.x : -bullet / 2; // as `align` has it
    const middle = line - ink.measureText("H").actualBoundingBoxAscent / 2;

    const colour = (value: string): string => {
      canvas.style.color = value;
      return view.getComputedStyle(canvas).color;
    };
    const [own, accent, none] = [style.webkitTextFillColor || style.color, colour("var(--xpui-accent)"), colour("color-mix(in oklab, var(--xpui-accent) 1%, transparent)")];
    const light = ink.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, accent);
    light.addColorStop(1, none);

    /** Draws around a point of the text, so that everything grows and closes on it. */
    const around = (atX: number, atY: number, wider: number, higher: number, how: () => void): void => {
      ink.setTransform(wider, 0, 0, higher, atX, atY);
      how();
    };
    const round = (): void => {
      ink.beginPath();
      ink.arc(0, 0, 1, 0, 2 * Math.PI);
      ink.fill();
    };
    function paint(ways: readonly number[]): void {
      ink!.setTransform(1, 0, 0, 1, 0, 0);
      ink!.clearRect(0, 0, canvas.width, canvas.height);
      // the dot and the blade are one thing: not quite half the way it stands up, then the letter opens out of it
      const all = signs.map((sign, i) => {
        const up = soft(clamp(ways[i]! / 0.45));
        const open = soft(clamp((ways[i]! - 0.45) / 0.55));
        return { ...sign, up, open, x: x + sign.dot + (sign.letter - sign.dot) * open };
      });
      ink!.fillStyle = light;
      for (const { up, open, x } of all) {
        ink!.globalAlpha = 0.6 * up * (1 - open);
        if (ink!.globalAlpha > 0 && x > left - startX && x < left - startX + wide) around(x, middle, 0.75 * em, 0.95 * em, round);
      }
      ink!.save();
      ink!.setTransform(1, 0, 0, 1, 0, 0);
      ink!.beginPath();
      ink!.rect(left - startX, 0, wide, canvas.height); // a long one is cut off where the field cuts it off
      ink!.clip();
      for (const { text, wide, up, open, x } of all) {
        ink!.fillStyle = own;
        ink!.globalAlpha = 1;
        if (up === 0) {
          around(x, dots, 1, 1, () => ink!.fillText(BULLET, dotFrom, 0));
          continue;
        }
        if (open > 0) around(x, line, open, 1, () => ink!.fillText(text, -wide / 2, 0));
        ink!.globalAlpha = 1 - clamp(open * 2.4);
        if (ink!.globalAlpha === 0) continue;
        ink!.fillStyle = `color-mix(in oklab, ${accent} ${Math.round(up * 100)}%, ${own})`;
        around(x, dotAt + (middle - dotAt) * up, dotWide + (BLADE * em - dotWide) * up, dotHigh + (TALL * em - dotHigh) * up, round);
      }
      ink!.restore();
    }

    const caret = page.activeElement === field ? (field.selectionStart ?? text.length) : text.length;
    drawing = { text, canvas, signs, caret, towards: shown ? "dots" : "letters", scrolled: field.scrollLeft, paint };
    field.style.setProperty("-webkit-text-fill-color", "transparent");
    moves.set({ front: shown ? 1 : 0 });
  }

  /** What is marked in the field, and how far it is scrolled: a browser may forget both when the field changes its kind. */
  function place(): () => void {
    const isHere = page.activeElement === field;
    const { selectionStart, selectionEnd, selectionDirection, scrollLeft } = field;
    return () => {
      if (isHere) field.setSelectionRange(selectionStart, selectionEnd, selectionDirection ?? "none");
      field.scrollLeft = scrollLeft;
    };
  }

  field.addEventListener("input", land, { signal });
  // the browser tells of a scroll as well when the field changes its kind and comes back to where it was
  field.addEventListener("scroll", () => void (drawing && Math.abs(field.scrollLeft - drawing.scrolled) > 0.5 && land()), { signal });
  // no frame comes while nobody sees the page, and the letters would wait there until somebody does
  page.addEventListener("visibilitychange", () => void (page.hidden && land()), { signal });
  align();
  page.fonts?.addEventListener?.("loadingdone", align, { signal }); // a face that came late has dots of its own
  signal.addEventListener("abort", () => {
    land();
    for (const name of ["letter-spacing", "text-indent"]) field.style.removeProperty(name);
  });

  return {
    get shown(): boolean {
      return shown;
    },
    /** "at once" for when nobody is to see it, as when the form goes. An error never comes out of it: the page is told of it. */
    set(on: boolean, how: "letter by letter" | "at once" = "letter by letter"): void {
      const isAtOnce = how === "at once";
      if (!isAtOnce && on === shown) return;
      const errors: unknown[] = [];
      /** Whatever goes wrong in one step, the drawing goes and the next one is taken: Hide hides. */
      const attempt = (step: () => void): void => {
        try {
          step();
        } catch (error) {
          land();
          errors.push(error);
        }
      };
      if (isAtOnce) land();
      else if (!drawing) attempt(start);
      shown = on;
      if (!isAtOnce || (field.type === "text") !== on) {
        let back: (() => void) | undefined;
        attempt(() => void (back = place()));
        attempt(() => void (field.type = on ? "text" : "password")); // a step of its own: nothing that fails beside it keeps it from being taken
        align();
        if (back) attempt(back);
      }
      isMoving = drawing !== undefined; // the first picture of it may have failed
      attempt(() => (isMoving ? moves.to({ front: on ? 1 : 0 }, springs.glide) : moves.set({ front: on ? 1 : 0 })));
      errors.forEach(tell); // only now, when there is nothing left to hide
    },
  };
}

/** A blade, half as wide and half as high, in the size of the type: higher than a letter. */
const BLADE = 0.082;
const TALL = 0.576;
