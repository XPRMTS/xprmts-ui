import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { putBack } from "../../behaviours/attributes.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount, everyFrame } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { outline } from "./outline.ts";
import { readShape, type Shape } from "./shape.ts";
import { arrowStep, bigStep, bothTimes, clock, marksIn, NEAR_END, UNKNOWN, wayOf, wide, type Way } from "./way.ts";

export const defaults = {
  /** How long the sound is, and its shape: what measure.ts prints. 0 and "" when nobody has measured it. */
  seconds: 0,
  shape: "",
  /** Between the two times that a screen reader hears: "0:07 of 0:20". */
  of: "of",
};

/** The shape starts this far in from each side of the plate. The block of the colour starts there too, so at 0:00 none of it is seen. */
const SLICE = 8;
/** How far the two halves part, and the room they keep to the edge of the plate. */
const PARTS = 13;
const ROOM = 7;
/** The seconds in the opening: how large, how far from their place, and the teeth that mark it. */
const FIGURES = 12;
const BESIDE = 4;
const TOOTH = 4;
/** A hand that rests this long opens the sound, and one that moves less than this rests. */
const REST_MS = 120;
const SLACK = 3;
/** A finger that goes this far more up or down than sideways is scrolling the page. Less is a hand that aims and drifts. */
const UPRIGHT = 12;
/** A finger may be about to scroll the page. It counts after this long, or when it goes sideways, or as it lifts. */
const FINGER_MS = 100;
const SIDEWAYS = 6;
/** A click this soon after a press played belongs to that press. */
const CLICKED_MS = 600;
/** Whoever waits less than this is not told that it loads. */
const LOADS_MS = 250;
/** It comes in softly, wherever it begins. */
const FADE_MS = 160;
const FADE_STEP = 16;

const OPEN = "data-xpui-open";
const NEAR = "data-xpui-near";
const READY = "data-xpui-ready";
const STATE = "data-xpui-state";
type State = "again" | "play" | "load" | "pause";
const ORDER: readonly State[] = ["again", "play", "load", "pause"];

/** Every player of a page brings its own copy of this code, and only one of them sounds. */
const SOUNDS = Symbol.for("xpui.sounds");

interface Held {
  readonly id: number;
  /** The time under the hand, and where the hand is on the plate, from 0 to 1. */
  time: number;
  at: number;
  /** Where it came to rest last: across the plate from 0 to 1, and up and down on the screen. */
  rested: number;
  restedY: number;
  /** It was playing when the hand came. */
  readonly wasPlaying: boolean;
  /** Where on the screen it took hold, and whether it has gone sideways since: only then does a finger keep the page still. */
  readonly from: { readonly x: number; readonly y: number };
  sideways: boolean;
}

/**
 * The browser's own audio element plays. What is drawn is asked of it on every frame: there is no second clock that could run
 * ahead of the sound or stay behind it.
 */
export const mount = createMount(defaults, (context) => {
  const { root, options, signal } = context;
  const find = <Part extends Element = HTMLElement>(name: string): Part => root.querySelector<Part>(`.xpui-audio-player__${name}`)!;
  const audio = find<HTMLAudioElement>("own");
  const range = find<HTMLInputElement>("range");
  const [plate, played, atText, leftText, button] = [find("plate"), find("played"), find("at"), find("left"), find("button")];
  const words = [...button.querySelectorAll<HTMLElement>("[data-xpui-word]")];
  const layers = [...root.querySelectorAll<SVGSVGElement>(".xpui-audio-player__drawing")].map((svg) => ({ svg, path: svg.querySelector("path")!, numbers: svg.querySelector("svg")! }));
  const nears = [...root.querySelectorAll<HTMLElement>(".xpui-audio-player__near")];
  const page = root.ownerDocument;
  const view = page.defaultView!;
  const sounding = page as unknown as Record<symbol, HTMLAudioElement | undefined>;

  const shape: Shape = readShape(options.shape);
  let seconds = options.seconds > 0 ? options.seconds : 0;
  /** A place that was chosen, and that the sound has not been sent to yet: nothing is loaded before someone presses. */
  let wanted: number | undefined = 0;
  let held: Held | undefined;
  let wants = false; // somebody wants to hear it, whether it sounds already or not
  let failed = false;
  let isLate = false;
  /** Where the sound stood when it began to wait. */
  let stuckAt = 0;
  let late: ReturnType<typeof setTimeout> | undefined;
  let resting: ReturnType<typeof setTimeout> | undefined;
  let coming: ReturnType<typeof setTimeout> | undefined;
  let fading: ReturnType<typeof setInterval> | undefined;
  let loudness: number | undefined; // the page's own, while it comes in
  /** Where the sound stood when it went silent for the start. It rises once it has gone on from there. */
  let quietAt: number | undefined;
  let ticking = false;
  /** The slider's value as it was last written. */
  let written = 0;
  /** Where the hand is while the sound is open, from 0 to 1. */
  let hand = 0;
  /** In whole pixels of the screen. */
  let size = { width: 0, height: 0, slice: 0, ratio: 1 };
  let drawn = "";
  let way: Way = wayOf(1, 1);
  /** The ticks in the opening, and the times written at some of them: the edge passes the times one by one. */
  let ticks: readonly number[] = [];
  let marks: readonly number[] = [];
  /** Where the seconds stand once it is open. They stand there from the first frame on, so that while it opens two never lie on each other. */
  let opened: Way = way;
  let going = 0;

  const move = createSprings(context, { open: 0, shut: 0, passed: 0 }, draw);

  /** Without a list nobody knows how long it is before it has been loaded. Until then a place is only a share of the whole. */
  const whole = (): number => seconds || 1;
  const place = (): number => held?.time ?? (move.now.shut || (wanted ?? audio.currentTime));

  function draw(): void {
    const { width, height, ratio } = size;
    if (!width) return;
    const { open, passed } = move.now;
    const key = [width, height, ratio, seconds, shape.length, open && hand, open, open && passed].join();
    if (key !== drawn) {
      drawn = key;
      way = wayOf(width, whole(), hand, open, ratio);
      const middle = Math.round(height / 2);
      const gap = Math.round(PARTS * ratio * open);
      const line = Math.max(1, Math.round(ratio));
      opened = wayOf(width, whole(), hand, 1, ratio);
      ({ ticks, labels: marks } = open && seconds ? marksIn(opened, (tenths) => (FIGURES * wide(clock(seconds, tenths)) + 2 * BESIDE) * ratio) : { ticks: [], labels: [] });
      // the walls of the opening uncover them, and a tooth stands only where the opening already is
      const inside = ticks.map((time) => Math.round(opened.x(time))).filter((x) => x >= Math.round(way.from) && x + line <= Math.round(way.to));
      const teeth = inside.map((x) => [middle - gap, middle + gap - Math.round(TOOTH * ratio)].map((y) => `M${x} ${y}h${line}v${Math.round(TOOTH * ratio)}h-${line}z`).join("")).join("");
      const d = outline(shape, way, whole(), { width, middle, high: middle - Math.round((PARTS + ROOM) * ratio), line, gap }) + (open > 0.5 ? teeth : "");
      for (const { path } of layers) path.setAttribute("d", d);
      figure(gap, middle, passed);
    }
    if (held) held.time = Math.min(whole(), way.time(held.at * width));
    const time = place();
    const edge = Math.round(way.x(time));
    const behind = marks.filter((time) => Math.round(way.x(time)) < edge).length;
    if (marks.length && behind !== going) {
      const isNew = going < 0;
      going = behind;
      if (isNew) move.set({ passed: behind });
      else move.to({ passed: behind }, springs.track, { passed: 40 });
    }
    const across = `${edge / ratio}px`; // from where the shape starts, so that nothing is played at 0:00
    if (played.style.width !== across) played.style.width = across;
    const [at, left] = seconds ? bothTimes(time, seconds, held !== undefined) : [UNKNOWN, ""];
    if (atText.textContent !== at) atText.textContent = at;
    if (leftText.textContent !== left) leftText.textContent = left;
    // the slider's value and spoken text follow the place, a whole second at a time, while it plays too (see tell)
    tell();
  }

  /**
   * The seconds in the opening. One that is still to come stands after its place and one that has passed before it, so the edge
   * never stands in a number: as it goes by, the number slips to the other side behind it. Both layers have them, each in its colour.
   */
  function figure(gap: number, middle: number, passed: number): void {
    const { ratio } = size;
    for (const { numbers } of layers) {
      const box = { x: Math.round(way.from), y: middle - gap, width: Math.max(0, Math.round(way.to) - Math.round(way.from)), height: 2 * gap };
      for (const [name, value] of Object.entries(box)) numbers.setAttribute(name, `${value}`);
      while (numbers.childElementCount > marks.length) numbers.lastElementChild!.remove();
      marks.forEach((time, i) => {
        const text = numbers.children[i] ?? numbers.appendChild(page.createElementNS("http://www.w3.org/2000/svg", "text"));
        const words = clock(time, time % 1 > 0);
        const side = 1 - 2 * Math.max(0, Math.min(1, passed - i));
        text.textContent = words;
        text.setAttribute("x", `${opened.x(time) - box.x + side * (BESIDE + (FIGURES * wide(words)) / 2) * ratio}`);
        text.setAttribute("y", `${gap}`);
        text.setAttribute("font-size", `${FIGURES * ratio}`);
      });
    }
  }

  /** The slider's value and its spoken text, always in step: a whole second each, so a screen reader hears at most one a second. */
  function tell(): void {
    const value = `${place() >= whole() - NEAR_END ? Math.round(whole()) : Math.floor(place() + 0.02)}`;
    if (range.max !== `${Math.round(whole())}`) range.max = `${Math.round(whole())}`;
    if (range.value !== value) range.value = value;
    written = Number(value);
    const text = seconds ? `${bothTimes(place(), seconds)[0]} ${options.of} ${bothTimes(0, seconds)[1].slice(1)}` : UNKNOWN;
    if (range.getAttribute("aria-valuetext") !== text) range.setAttribute("aria-valuetext", text);
  }

  function say(): void {
    const state: State = failed ? "again" : !wants ? "play" : isLate ? "load" : "pause";
    root.setAttribute(STATE, state);
    for (const word of words) {
      const behind = ORDER.indexOf(word.dataset.xpuiWord as State) - ORDER.indexOf(state);
      word.dataset.xpuiSide = behind < 0 ? "gone" : behind > 0 ? "next" : "now";
      if (behind) word.setAttribute("aria-hidden", "true");
      else word.removeAttribute("aria-hidden");
    }
  }

  /** It should sound and does not: the word says so, but only when that takes a while. */
  function waits(on: boolean): void {
    clearTimeout(late);
    late = undefined;
    stuckAt = audio.currentTime;
    if (on) late = setTimeout(() => ((isLate = true), say()), LOADS_MS);
    else isLate = false;
    say();
  }

  /** Silent from the press until the sound really goes: the first press loads the file, and that can take a while. */
  function fade(on: boolean): void {
    clearInterval(fading);
    fading = undefined;
    if (loudness !== undefined) audio.volume = loudness;
    loudness = quietAt = undefined;
    if (!on) return;
    loudness = audio.volume;
    quietAt = audio.currentTime;
    audio.volume = 0;
  }
  /** It sounds: now it comes in, softly. */
  function rise(): void {
    if (loudness === undefined || quietAt === undefined || fading !== undefined || audio.paused || audio.seeking || Math.abs(audio.currentTime - quietAt) < 0.02) return;
    const full = loudness;
    const began = performance.now();
    fading = setInterval(() => {
      const share = Math.min(1, (performance.now() - began) / FADE_MS);
      if (share === 1) return fade(false);
      audio.volume = full * share * share;
    }, FADE_STEP);
  }

  function follow(): void {
    if (ticking) return;
    ticking = true;
    everyFrame(() => {
      rise();
      draw();
      return (ticking = !audio.paused);
    }, signal);
  }

  /** Sends the sound to the place that was chosen, as soon as it knows places. Very near the end there is nothing left to hear. */
  function send(): void {
    if (wanted === undefined || audio.readyState < 1) return;
    const to = Math.max(0, Math.min(wanted, whole() - NEAR_END));
    wanted = undefined;
    if (Math.abs(audio.currentTime - to) > 1e-3) audio.currentTime = to;
    if (quietAt !== undefined && fading === undefined) quietAt = to; // what it rises from is where it was sent, not where it stood before
  }

  function play(from?: number): void {
    move.set({ shut: 0 });
    if (from !== undefined) wanted = Math.max(0, Math.min(from, whole()));
    if (failed || audio.error) {
      wanted ??= audio.currentTime;
      audio.load();
    }
    failed = false;
    wants = true;
    send();
    if (audio.paused) fade(true);
    waits(audio.readyState < 3);
    draw();
    audio.play().catch((error: DOMException) => {
      if (signal.aborted || error.name === "AbortError") return; // somebody has stopped it meanwhile
      if (error.name === "NotAllowedError") pause();
      else refuse();
    });
  }
  function pause(): void {
    wants = false;
    audio.pause();
    waits(false);
    draw();
  }
  function refuse(): void {
    if (!wants) return;
    wants = false;
    failed = true;
    wanted ??= audio.currentTime;
    waits(false);
    draw();
    announce(root, find("problem").textContent ?? "");
  }
  function seek(to: number): void {
    move.set({ shut: 0 });
    wanted = Math.max(0, Math.min(to, whole()));
    send();
    draw();
    tell();
  }

  // the sound itself
  const heard = (type: string, then: () => void): void => audio.addEventListener(type, then, { signal });
  function known(): void {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      if (!seconds && wanted) wanted *= audio.duration; // a share, until now
      if (!seconds && held) held.time *= audio.duration;
      seconds = audio.duration;
    }
    if (!held) send();
    draw();
  }
  heard("loadedmetadata", known);
  heard("play", () => {
    const other = sounding[SOUNDS];
    sounding[SOUNDS] = audio;
    if (other && other !== audio) other.pause();
    if (wants) return follow();
    wants = true; // a key of the keyboard, or the page
    say();
    follow();
  });
  heard("playing", () => (waits(false), follow()));
  heard("waiting", () => wants && waits(true));
  heard("pause", () => {
    if (held || !audio.paused || audio.ended) return;
    fade(false);
    wants = false;
    waits(false);
    draw();
  });
  // after a seek Safari does not always say "playing" again, nor that it has enough: a sound that goes on is enough
  const runs = (): void => {
    if (wants && !audio.paused && (isLate || late !== undefined) && (audio.readyState >= 3 || Math.abs(audio.currentTime - stuckAt) > 0.05)) waits(false);
  };
  heard("seeked", () => (runs(), draw()));
  heard("timeupdate", () => (runs(), rise()));
  // a sound sent somewhere else starts there again
  for (const type of ["seeking", "waiting"]) heard(type, () => fading === undefined && quietAt !== undefined && (quietAt = audio.currentTime));
  heard("error", refuse);
  heard("ended", () => {
    fade(false);
    wants = false;
    wanted = 0;
    if (!held) {
      move.set({ shut: seconds });
      move.to({ shut: 0 }, springs.sheet, { shut: size.width / whole() });
    }
    waits(false);
    tell();
  });

  // the hand
  const share = (event: MouseEvent): number => {
    const { x, width } = pointIn(plate, event);
    const room = width - 2 * SLICE;
    return room > 0 ? Math.max(0, Math.min(1, (x - SLICE) / room)) : 0;
  };
  /** The sound waits for the hand, so it is never somewhere else than the edge. */
  function waitsForHand(): void {
    if (wants && !audio.paused) audio.pause();
  }
  function rest(): void {
    clearTimeout(resting);
    resting = setTimeout(() => {
      if (!held) return;
      // what is still closing closes first: it has the place of another rest
      if (move.now.open > 0.004) return rest();
      hand = held.at;
      waitsForHand();
      going = -1; // it opens with each number on its side already
      root.setAttribute(OPEN, "");
      move.to({ open: 1 }, springs.touch, { open: size.width / 4 });
    }, REST_MS);
  }
  function shut(): void {
    clearTimeout(resting);
    root.removeAttribute(OPEN);
    move.to({ open: 0 }, springs.touch, { open: size.width / 4 });
  }
  function take(event: PointerEvent, sideways = event.pointerType !== "touch"): void {
    const at = share(event);
    held = { id: event.pointerId, at, rested: at, restedY: event.clientY, time: 0, wasPlaying: wants, from: { x: event.clientX, y: event.clientY }, sideways };
    plate.setPointerCapture?.(event.pointerId);
    range.focus({ preventScroll: true, focusVisible: false } as FocusOptions); // a press is no key: the keyboard ring stays away
    root.removeAttribute(NEAR);
    root.setAttribute("data-xpui-held", "");
    // a finger may still be a thumb on its way down the page: the sound only waits for it once it aims, so scrolling past never breaks it
    if (held.sideways) waitsForHand();
    move.set({ shut: 0 });
    rest();
  }
  /** A hand has chosen a place: a sound that plays goes on from there, and one that does not stays as it is, at that place. */
  function goTo(time: number, playing: boolean): void {
    if (playing) play(time);
    else seek(time);
  }
  function letGo(counts: boolean): void {
    clearTimeout(coming);
    coming = undefined;
    if (!held) return;
    const { time, wasPlaying } = held;
    held = undefined;
    root.removeAttribute("data-xpui-held");
    shut();
    if (counts) {
      waitsForHand(); // a finger never paused it: it starts again from silence at the new place, as under a mouse
      goTo(time, wasPlaying);
      answered = performance.now();
    } else if (wasPlaying) play();
    draw();
  }

  let down: PointerEvent | undefined;
  /** When a press last played, so that the click that ends it does not play it a second time. */
  let answered = -Infinity;
  plate.addEventListener("pointerdown", (event) => {
    // when this returns early (a second press while held, another pointer) the cancelled mousedown keeps the focus where it was: harmless
    if (!event.isPrimary || event.button !== 0 || held) return;
    down = event;
    if (event.pointerType !== "touch") return take(event);
    clearTimeout(coming);
    coming = setTimeout(() => ((coming = undefined), down && take(down)), FINGER_MS);
  }, { signal });
  // the slider on the bar ignores the pointer, so the press lands on the bar: left alone, the browser's own focus move after pointerdown
  // takes the focus from the slider to whatever is focusable around it, and the arrows would reach nothing
  plate.addEventListener("mousedown", (event) => void (event.button === 0 && event.preventDefault()), { signal });
  plate.addEventListener("pointermove", (event) => {
    // it says where a press would go, so it is gone with the press, and comes back when the hand goes somewhere else
    if (event.pointerType !== "touch") root.toggleAttribute(NEAR, !held);
    if (event.pointerType !== "touch") for (const near of nears) near.style.translate = `${Math.round((SLICE + share(event) * (size.width / size.ratio)) * size.ratio) / size.ratio}px`;
    if (down?.pointerId !== event.pointerId) return;
    if (coming !== undefined) {
      const aside = Math.abs(event.clientX - down.clientX);
      if (aside > SIDEWAYS && aside > Math.abs(event.clientY - down.clientY)) {
        clearTimeout(coming);
        coming = undefined;
        take(event, true);
      } else down = event;
      return;
    }
    if (!held) return;
    if (!held.sideways) {
      // a thumb that rested a moment and then goes up or down scrolls the page: it never had the sound
      const [aside, upright] = [Math.abs(event.clientX - held.from.x), Math.abs(event.clientY - held.from.y)];
      if (upright > UPRIGHT && upright > aside) {
        down = undefined;
        return letGo(false);
      }
      held.sideways = aside > SIDEWAYS;
      if (held.sideways) waitsForHand();
      // a finger on its way up or down is not resting: the sound opens, and waits for it, only once it is still
      else if (Math.abs(event.clientY - held.restedY) > SLACK && !root.hasAttribute(OPEN)) {
        held.restedY = event.clientY;
        rest();
      }
    }
    held.at = share(event);
    const px = size.width / size.ratio;
    const isOpen = root.hasAttribute(OPEN);
    // past the opening it is about another place: the whole sound comes back, and opens again where the hand rests next
    if (isOpen && (held.at * size.width < way.from - size.ratio || held.at * size.width > way.to + size.ratio) && move.now.open > 0.9) shut();
    if (!root.hasAttribute(OPEN) && Math.abs(held.at - held.rested) * px > SLACK) {
      held.rested = held.at;
      rest();
    }
    draw();
  }, { signal });
  // after a drag WebKit leaves out the pointer events of the next press, and only its click comes: that plays from there all the same
  plate.addEventListener("click", (event) => {
    if (held || event.detail === 0 || performance.now() - answered < CLICKED_MS) return;
    goTo(share(event) * whole(), wants);
  }, { signal });
  plate.addEventListener("pointerleave", () => root.removeAttribute(NEAR), { signal });
  plate.addEventListener("pointerup", (event) => {
    if (down?.pointerId !== event.pointerId) return;
    down = undefined;
    if (coming !== undefined) take(event);
    letGo(true);
  }, { signal });
  for (const type of ["pointercancel", "lostpointercapture"] as const) {
    plate.addEventListener(type, (event) => {
      if (down?.pointerId !== event.pointerId) return;
      down = undefined;
      letGo(false);
    }, { signal });
  }
  // once the finger has gone sideways with the sound, the page stays where it is
  plate.addEventListener("touchmove", (event) => held?.sideways && event.cancelable && event.preventDefault(), { signal, passive: false });

  // the keys
  /**
   * A press gave the slider the focus without its ring, and Chromium does not bring it back for the keys that follow, nor when it is
   * asked to focus what has the focus already. So the focus leaves and comes back, once, with the first key.
   */
  const ring = (): void => {
    if (page.activeElement !== range || range.matches(":focus-visible")) return;
    range.blur();
    range.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  };
  button.addEventListener("click", () => (wants ? pause() : play()), { signal });
  root.addEventListener("keydown", (event) => {
    const { key, target, repeat, shiftKey, ctrlKey, metaKey, altKey } = event;
    if (ctrlKey || metaKey || altKey || (target !== range && target !== button)) return;
    if (key === "Escape") {
      if (held) {
        down = undefined;
        letGo(false);
        answered = performance.now(); // the click that ends this press is not another place
      } else if (wants) pause();
      else return;
    } else if (key === " " && target === range) {
      if (!repeat && !held) button.click();
    } else {
      const step = shiftKey ? bigStep(seconds) : arrowStep(seconds);
      const steps: Record<string, number> = { ArrowRight: step, ArrowLeft: -step, ...(target === range && { ArrowUp: step, ArrowDown: -step, PageUp: 30, PageDown: -30, Home: -Infinity, End: Infinity }) };
      const by = steps[key];
      if (by === undefined) return;
      event.preventDefault(); // also before the length is known: the browser's own slider would go there
      if (!held && seconds) seek(place() + by);
      ring();
      return;
    }
    ring();
    event.preventDefault();
  }, { signal });
  // leaving the page, also into the back-forward cache, ends the sound
  view.addEventListener("pagehide", pause, { signal });
  // a screen reader moves the slider without any key
  range.addEventListener("input", () => {
    if (!seconds) range.value = `${written}`;
    else seek(place() + range.valueAsNumber - written);
  }, { signal });

  function fit(width: number, height: number): void {
    const ratio = view.devicePixelRatio || 1;
    const slice = Math.round(SLICE * ratio);
    size = { width: Math.max(0, Math.floor(width * ratio) - 2 * slice), height: Math.round(height * ratio), slice, ratio };
    played.style.left = `${slice / ratio}px`;
    layers.forEach(({ svg }, i) => {
      svg.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
      // the second layer lies in the block of the colour (markup.ts), which starts where the shape does
      Object.assign(svg.style, { left: i ? "0px" : `${slice / ratio}px`, width: `${size.width / ratio}px`, height: `${size.height / ratio}px` });
    });
    draw();
  }
  let seen = { width: 0, height: 0 };
  const sizes = new view.ResizeObserver(([entry]) => {
    seen = entry!.contentRect;
    fit(seen.width, seen.height);
  });
  sizes.observe(plate);
  // a page that is zoomed, or goes to another screen, can keep its size in its own pixels
  (function watch(): void {
    if (signal.aborted) return;
    view.matchMedia(`(resolution: ${view.devicePixelRatio || 1}dppx)`).addEventListener("change", () => (fit(seen.width, seen.height), watch()), { signal, once: true });
  })();

  putBack(signal, [[root, STATE, READY, OPEN, NEAR, "data-xpui-held"], [range, "max", "aria-valuetext"], ...words.map((word) => [word, "data-xpui-side", "aria-hidden"] as const)]);
  prepareAnnounce(context);
  say();
  tell();
  root.setAttribute(READY, "");
  if (audio.readyState >= 1) known(); // mounted again: the element knows its length, and won't say it a second time

  signal.addEventListener("abort", () => {
    sizes.disconnect();
    for (const timer of [late, resting, coming]) clearTimeout(timer);
    fade(false);
    audio.pause();
    if (sounding[SOUNDS] === audio) sounding[SOUNDS] = undefined;
    for (const { svg, path, numbers } of layers) {
      for (const name of ["style", "viewBox"]) svg.removeAttribute(name);
      path.removeAttribute("d");
      numbers.replaceChildren();
    }
    for (const element of [played, ...nears]) element.removeAttribute("style");
    atText.textContent = leftText.textContent = "";
  });

  return {
    /** Plays from that second, or from where it stands. A browser refuses it where nobody has pressed anything yet. */
    play,
    pause,
    /** Goes there, and loads nothing for it. */
    seek,
  };
});
