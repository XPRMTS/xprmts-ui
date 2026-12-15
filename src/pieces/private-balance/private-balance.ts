import { createHold, onScreen, type Press } from "../../behaviours/hold.ts";
import { createLight } from "../../behaviours/light.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { FINGER_MS } from "../../behaviours/touch.ts";
import { createMount, everyFrame } from "../../core/runtime/index.ts";
import { defineSpring, type Spring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";

const NAME = "xpui-private-balance";
/** On the root, when the amount is to be seen and when it is gone again. Neither says how much it is. */
export const SHOW = `${NAME}-show`;
export const HIDE = `${NAME}-hide`;

export interface PrivateBalanceOptions {
  /** How the figures settle, from the first to the last. */
  opening: Spring;
  /** Shows an invented amount until `set` gives a real one. The sample on our site has it, and nobody else needs it. */
  sample: boolean;
}

/** The amount as it is to be read, or the way to get it. A function is asked each time somebody looks, and never before. */
export type Amount = string | (() => string | undefined | Promise<string | undefined>);

export const defaults: PrivateBalanceOptions = { opening: defineSpring(64, 1), sample: false };

/** For this long only the button and the light in the blades answer: a tap never puts the amount on the page, and a thumb can still scroll away. */
export const WAIT_MS = 250;
const TAP_MS = 2200; // long enough to read what the button says after a tap
const CLOSING = defineSpring(324, 1);

/** Shares of the line. A blade closes while the front passes this much of it, and a figure turns for this much. */
const BLADE = 0.14;
const TURN = 0.6;
/** Each figure opens this often as another one before it stays. */
const OTHERS = 2;

const clamp = (value: number): number => Math.min(1, Math.max(0, value));
const isFigure = (sign: string): boolean => /\d/.test(sign);

/** How far one blade still stands open, 1 to 0, when the front has come to `at`. `middle` is where it stands, as a share of the line. */
export const blade = (middle: number, at: number): number => {
  const left = 1 - clamp((at - middle) / BLADE);
  return left * left * (3 - 2 * left);
};

/**
 * One sign of the amount. `end` is its right edge, as a share of the line: it waits until no blade stands over it. `open` is how
 * wide it is, 0 to 1, and `stage` which figure is to be seen: from `OTHERS` on it is the real one.
 */
export function turn(end: number, at: number, others = OTHERS): { readonly open: number; readonly stage: number; readonly settled: number } {
  const way = clamp((at - end - BLADE) / TURN) * (others + 0.5);
  const stage = Math.min(others, Math.floor(way));
  return { open: Math.abs(Math.sin(Math.PI * way)), stage, settled: clamp((way - others) * 2) };
}
/** Here the last figure has settled. */
const FULL = 1 + BLADE + TURN;

interface Sign {
  readonly place: HTMLElement;
  readonly real: string;
  readonly end: number;
  stage: number;
}

/**
 * An amount that is there and kept from you, behind a row of blades. Hold the button, and they light up under your finger; keep
 * holding, and they close one after another, and in their place the figures turn and settle. Let go, and the blades are back.
 * While it is hidden the amount is nowhere on the page. Given as a function, it is in no script either until somebody looks.
 */
export const mount = createMount(defaults, (context) => {
  const { root, options, signal } = context;
  const page = root.ownerDocument;
  const find = (part: string): HTMLElement => root.querySelector<HTMLElement>(`.${NAME}__${part}`)!;
  const [block, line, figure, toggle, slice, described, says, said] = ["block", "line", "figure", "show", "hold", "state", "says", "said"].map(find) as [
    HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement,
  ];
  const blades = [...root.querySelectorAll<HTMLElement>(`.${NAME}__blade`)];
  const hidden = says.textContent;

  let source: Amount = options.sample ? () => "$1,234.56" : "";
  let amount = "";
  let isKnown = false;
  let asked = 0; // an answer to a question before the last one is not listened to
  let hears: (() => void) | undefined;
  let state: "rest" | "held" | "open" | "tap" | "kept" | "none" = "rest";
  let isShown = false; // and so the amount is on the page
  let held: Press | undefined;
  let signs: Sign[] = [];
  let from = 0.5; // where the light comes from, as a share of the line
  let room = 0;
  let later: ReturnType<typeof setTimeout> | undefined;

  function enter(next: typeof state): void {
    clearTimeout(later);
    state = next;
    root.setAttribute("data-xpui-state", next);
    toggle.setAttribute("aria-pressed", String(next === "kept"));
    if (next === "kept") slice.setAttribute("aria-disabled", "true");
    else slice.removeAttribute("aria-disabled");
    if (next === "tap" || next === "none") later = setTimeout(enter, TAP_MS, "rest");
  }

  // ---- how it stands depends only on two numbers: how lit the blades are, and how far the front has come

  const moves = createSprings(context, { lit: 0, front: 0 }, draw);

  function draw({ lit, front }: Record<"lit" | "front", number>): void {
    if (!isShown && front < 0.002) {
      figure.replaceChildren();
      signs = [];
    }
    const at = front * FULL;
    line.style.setProperty(`--${NAME}-from`, `${(from * 100).toFixed(1)}%`);
    line.style.setProperty(`--${NAME}-glow`, (lit * (1 - front)).toFixed(3));
    for (const [i, one] of blades.entries()) {
      const middle = (i + 0.5) / blades.length;
      const light = clamp(lit * 1.6 - Math.abs(middle - from) * 0.6);
      one.style.setProperty(`--${NAME}-open`, blade(middle, at).toFixed(3));
      one.style.setProperty(`--${NAME}-lit`, light.toFixed(3));
    }
    for (const sign of signs) {
      const { open, stage, settled } = turn(sign.end, at, isFigure(sign.real) ? OTHERS : 0);
      const isReal = stage === (isFigure(sign.real) ? OTHERS : 0);
      if (stage !== sign.stage) {
        sign.stage = stage;
        sign.place.textContent = isReal ? sign.real : String(Math.floor(Math.random() * 10));
      }
      sign.place.style.setProperty(`--${NAME}-open`, open.toFixed(3));
      sign.place.style.setProperty(`--${NAME}-lit`, (1 - settled).toFixed(3));
    }
  }

  /** It goes off the page with everything around it, and then nobody lets go and no focus leaves. */
  const gone = new MutationObserver(() => root.isConnected || leave());

  /** Asks for the amount, and calls `then` once it is there. No answer counts as none. */
  function ask(then?: () => void): void {
    const mine = ++asked;
    hears = then;
    isKnown = false;
    const hear = (text?: string): void => {
      if (mine !== asked || signal.aborted) return;
      amount = (text ?? "").trim();
      isKnown = true;
      then?.();
    };
    if (typeof source === "string") hear(source);
    else void Promise.resolve().then(source).then(hear, () => hear());
  }
  function forget(): void {
    asked++;
    isKnown = false;
    amount = "";
  }

  function light(x: number): void {
    from = clamp(x / (block.offsetWidth || 1));
    moves.to({ lit: 1 }, springs.track);
  }
  function reveal(): void {
    isShown = true;
    write();
    for (const around of [root.getRootNode(), page]) gone.observe(around, { childList: true, subtree: true });
    moves.to({ front: 1 }, options.opening);
    root.dispatchEvent(new CustomEvent(SHOW, { bubbles: true }));
  }

  /** A place for each sign. Every figure is as wide as every other, so an eight stands there until the real one is to be seen. */
  function write(): void {
    says.textContent = amount;
    figure.style.removeProperty(`--${NAME}-fit`);
    signs = Array.from(amount, (real) => {
      const place = page.createElement("span");
      place.className = `${NAME}__sign`;
      place.textContent = isFigure(real) ? "8" : real;
      return { place, real, end: 0, stage: -1 };
    });
    figure.replaceChildren(...signs.map(({ place }) => place));
    room = line.offsetWidth;
    const width = figure.offsetWidth;
    if (width > room) figure.style.setProperty(`--${NAME}-fit`, String(room / width));
    let end = 0;
    signs = signs.map((sign) => ({ ...sign, end: clamp((end += sign.place.offsetWidth) / (room || 1)) })); // in the size that fits
    draw(moves.now);
  }

  function close(how: "softly" | "once" = "softly"): void {
    const wasShown = isShown;
    isShown = false;
    forget();
    says.textContent = hidden;
    said.textContent = "";
    gone.disconnect();
    if (how === "once") moves.set({ lit: 0, front: 0 });
    else {
      moves.to({ front: 0 }, CLOSING);
      moves.to({ lit: 0 }, springs.glide);
      draw(moves.now);
    }
    if (wasShown) root.dispatchEvent(new CustomEvent(HIDE, { bubbles: true }));
  }

  /** Nobody is looking any more: the amount is off the page now, and not when the blades are back. */
  function leave(): void {
    if (held) hold.drain();
    close("once");
    if (state !== "tap" && state !== "rest") enter("rest");
  }

  // ---- what people do

  const under = createLight([{ layer: slice, on: "block" }], signal);
  const hold = createHold(
    context,
    { button: slice, accepts: (target) => state !== "kept" && slice.contains(target), back: springs.share, settleMs: WAIT_MS },
    {
      start(press) {
        if (press.by === "click") return show(say);
        held = press;
        enter("held");
        under.hold(press.point && onScreen(root, press.point));
        light(press.point?.x ?? block.offsetWidth / 2);
        ask();
        // counted in frames that were seen. The first one says nothing about how long it has been
        let ms = (press.pointerType === "touch" ? FINGER_MS : 0) - 1000 / 60;
        everyFrame((seconds) => {
          if (held !== press) return false;
          ms += seconds * 1000;
          if (ms < WAIT_MS || !isKnown) return true; // an amount that takes longer: the blades stay lit
          if (amount === "") {
            enter("none");
            moves.to({ lit: 0 }, springs.glide);
          } else {
            enter("open");
            reveal();
          }
          if (press.by === "key") say();
          return false;
        }, signal);
      },
      end(how) {
        held = undefined;
        under.leave();
        close();
        if (state !== "none") enter(state === "held" && how === "let-go" ? "tap" : "rest");
      },
    },
  );

  /** Until it is hidden again, or the focus leaves. */
  function show(told?: () => void): void {
    if (state === "kept") return;
    if (held) hold.drain();
    enter("kept");
    const { left, width, top } = toggle.getBoundingClientRect();
    light(pointIn(block, { clientX: left + width / 2, clientY: top }).x);
    ask(() => {
      if (amount === "") {
        enter("none");
        moves.to({ lit: 0 }, springs.glide);
      } else reveal();
      told?.();
    });
  }
  function hide(): void {
    if (state !== "kept") return;
    close();
    enter("rest");
  }
  function say(): void {
    said.textContent = state === "none" ? slice.querySelector(`[data-xpui-when~="none"]`)!.textContent : described.textContent;
  }
  toggle.addEventListener("click", () => {
    if (state === "kept") return hide();
    toggle.focus({ preventScroll: true }); // Safari doesn't by itself, and then no focus could leave
    show(say);
  }, { signal });
  // pressed above the button: that's where to hold
  block.addEventListener("click", (event) => {
    if (isShown || (event.target as Element).closest("button")) return;
    under.hold(event);
    under.leave();
  }, { signal });

  root.addEventListener("focusout", ({ relatedTarget }) => {
    if (held?.by !== "pointer" && !root.contains(relatedTarget as Node | null)) leave();
  }, { signal });
  page.defaultView?.addEventListener("blur", leave, { signal });
  page.addEventListener("visibilitychange", () => page.visibilityState === "hidden" && leave(), { signal });

  // a new width or a late typeface: the amount is measured again, and nothing turns a second time
  const again = (): void => void (isShown && write());
  const sizes = new ResizeObserver(() => void (line.offsetWidth !== room && again()));
  sizes.observe(line);
  void page.fonts?.ready.then(() => signal.aborted || again());

  const id = described.id;
  described.id ||= `${NAME}-${Math.random().toString(36).slice(2, 8)}`;
  for (const button of [toggle, slice]) button.setAttribute("aria-describedby", described.id);
  enter("rest");

  signal.addEventListener("abort", () => {
    sizes.disconnect();
    held = undefined;
    close("once");
    enter("rest");
    figure.style.removeProperty(`--${NAME}-fit`);
    for (const name of ["from", "glow"]) line.style.removeProperty(`--${NAME}-${name}`);
    for (const one of blades) for (const name of ["open", "lit"]) one.style.removeProperty(`--${NAME}-${name}`);
    root.removeAttribute("data-xpui-state");
    if (id) described.id = id;
    else described.removeAttribute("id");
    for (const button of [toggle, slice]) button.removeAttribute("aria-describedby");
  });

  return {
    /**
     * Where the amount comes from: `set(() => readBalance())`. It is asked only while somebody holds or has pressed "Show", and
     * what it answered is forgotten as it is hidden. A text works as well. With none there is nothing to show yet.
     */
    set(from: Amount = ""): void {
      source = from;
      if (isShown) ask(() => (amount === "" ? leave() : write()));
      else if (state === "held" || state === "kept") ask(hears);
    },
    /** Shows it until `hide()`, or until the focus leaves the piece. It says nothing to a screen reader. */
    show: (): void => show(),
    hide,
  };
});
