import { SUNSET, cssOf, lightAt, mixed, skyAt, type Color } from "../../src/behaviours/sky.ts";
import { createSprings } from "../../src/behaviours/springs.ts";
import { createMount, everyFrame } from "../../src/core/runtime/index.ts";
import { defineSpring } from "../../src/core/spring.ts";
import { springs } from "../../src/tokens/motion.ts";
import { discPath } from "./disc.ts";
import { FIRST, LAST, LIFTS, NIGHTFALL, clockOf, lampAt, moonAt, nameOf, shadowAt, smooth, tonesAt } from "./hours.ts";

export const defaults = {
  /** Where a press on the sun goes: this hour of the day, or this one of the night. In minutes from midnight. */
  day: 11 * 60,
  night: 21.5 * 60,
};

/** What it tells the page, on its root: `{ minute, look }`. The page remembers it. */
export const events = { change: "xpui-daylight-change" } as const;

/** The sun's way after a press on it: slow enough to see the evening go by. */
const EVENING = defineSpring(49, 1);
/** How many shades the ground goes through as night falls, and how many a lamp has: so that both end without a last step that can be seen. */
const SHADES = 170;
/** A press that moves less than this is a press. */
const SLACK = 4;
/** What the disc is mixed with: near the horizon it has the colour of the sky behind it, and has to stand out from that. */
const WARM: Color = [255, 244, 214];
const PALE: Color = [226, 231, 246];

/** What has a shadow, and what is a lamp. In daylight.css they get their look. */
const LIT = ":is(.xpui-lit, .xpui-menu__panel, .xpui-dialog__form, .xpui-button)";
const LAMPS = ":is(.xpui-switch__track, .xpui-slider__drawing, .xpui-badge__one, .xpui-button)";

/** An element, or a rule of a stylesheet. */
type Styled = { readonly style: CSSStyleDeclaration };

/** Marks what a sun lights, with a number of its own, so that two of them on a page never light each other's things. */
const LIGHTS = "data-xpui-daylight";
const LOOK = ["data-xpui-ground", "data-xpui-theme"] as const;
let suns = 0;

const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/**
 * One sun over a whole page. It writes a handful of tokens on the page, or on the `data-xpui-daylight-area` around it, and the
 * stylesheet does the rest. Nothing outside of that area changes, and nothing runs while nothing moves.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const page = root.ownerDocument;
  const target = root.closest<HTMLElement>("[data-xpui-daylight-area]") ?? page.documentElement;
  const input = root.querySelector<HTMLInputElement>(".xpui-daylight__input")!;
  const strip = root.querySelector<HTMLElement>(".xpui-daylight__strip")!;
  const disc = root.querySelector<HTMLElement>(".xpui-daylight__disc")!;
  const shapes = root.querySelectorAll<SVGPathElement>(".xpui-daylight__disc path");
  const [name, clock] = [root.querySelector<HTMLElement>(".xpui-daylight__name")!, root.querySelector<HTMLElement>(".xpui-daylight__clock")!];

  const start = clamp(Number(input.value) || options.day, FIRST, LAST);
  const isNight = (minute: number): boolean => minute >= NIGHTFALL;
  /** Where the sun is going. While a hand has it, or the opening pass, that isn't known. */
  let goal: number | undefined = start;
  /** What was sent off last: night, and the lamps. */
  let [nightGoal, lampGoal] = [isNight(start) ? 1 : 0, lampAt(start)];
  const moves = createSprings({ root, motion, signal }, { minute: start, dark: nightGoal, lamp: lampGoal }, () => draw());
  let held: { readonly id: number; readonly x: number; readonly grip: number; readonly onDisc: boolean; moved: boolean; readonly width: number; readonly left: number } | undefined;
  /** Where the hand has it. It is drawn there once a frame, however often the hand is told of. */
  let wanted: number | undefined;
  /** The opening pass that is running. A new one takes its place. */
  let passing: object | undefined;

  /**
   * The colours are tokens of the page. One that changes costs a new look at every element there is, so shadows and lamps, which
   * change with every minute, stand in a rule of their own: that costs only the few elements it names.
   */
  const mine = String(++suns);
  const found = LOOK.map((attribute) => [attribute, target.getAttribute(attribute)] as const);
  target.setAttribute(LIGHTS, mine);
  const sheet = new (page.defaultView as unknown as typeof globalThis).CSSStyleSheet();
  sheet.replaceSync([LIT, LAMPS].map((things) => `:where([${LIGHTS}="${mine}"]) ${things} {}`).join(" "));
  page.adoptedStyleSheets.push(sheet);
  const [ofLight, ofLamps] = [...sheet.cssRules] as CSSStyleRule[];

  /** What stands there now, so that only what is new is written. */
  const written = new Map<Styled, Map<string, string>>();
  function write(place: Styled, property: string, value: string): void {
    let there = written.get(place);
    if (!there) written.set(place, (there = new Map()));
    if (there.get(property) === value) return;
    there.set(property, value);
    place.style.setProperty(property, value);
  }

  let wasSkipped = true;
  let drawn = moves.now.dark;
  /** The colours go a shade at a time, and every other picture is enough for that. At rest, and while night falls, they are all there. */
  function draw(isLast = false): void {
    const night = isNight(moves.now.minute) ? 1 : 0;
    const lamps = lampAt(moves.now.minute);
    if (night !== nightGoal) moves.to({ dark: (nightGoal = night) }, springs.turn, { dark: SHADES });
    if (lamps !== lampGoal) moves.to({ lamp: (lampGoal = lamps) }, springs.share, { lamp: SHADES });
    const { minute, dark, lamp } = moves.now; // only now: with less movement they are already there
    const isStill = minute === goal && dark === nightGoal && lamp === lampGoal;
    const isWhole = isLast || isStill || wasSkipped || dark !== drawn;
    wasSkipped = !isWhole;
    const tones = tonesAt(minute, dark);
    if (isWhole) for (const [token, color] of [["--xpui-ground", tones.ground], ["--xpui-surface", tones.surface], ["--xpui-surface-2", tones.second], ["--xpui-blade-open", tones.open], ["--xpui-bone", tones.ink], ["--xpui-bone-2", tones.quiet], ["--xpui-bone-3", tones.quiet], ["--xpui-daylight-bright", tones.bright]] as const) {
      write(target, token, cssOf(color));
    }
    const light = lightAt(minute);
    if (ofLight) {
      write(ofLight, "--xpui-daylight-from", light.body === "sun" ? `${Math.round((light.x * 90 * (1 - light.height * 0.5)) / 3) * 3}deg` : "45deg");
      write(ofLight, "--xpui-daylight-cast", shadowAt(minute, dark, LIFTS.card));
      write(ofLight, "--xpui-daylight-cast-high", shadowAt(minute, dark, LIFTS.menu));
      write(ofLight, "--xpui-daylight-cast-small", shadowAt(minute, dark, LIFTS.button));
    }
    if (ofLamps) write(ofLamps, "--xpui-daylight-lamp", lamp.toFixed(2));
    drawn = dark;
    const look = dark >= 0.5 ? "dark" : "light";
    if (target.getAttribute("data-xpui-ground") !== look) for (const attribute of LOOK) target.setAttribute(attribute, look);

    const moon = moonAt(minute);
    const body = light.body === "sun" ? light.color : lightAt(SUNSET - 1).color;
    write(root, "--xpui-daylight-at", ((minute - FIRST) / (LAST - FIRST)).toFixed(5));
    write(root, "--xpui-daylight-height", light.height.toFixed(4));
    write(root, "--xpui-daylight-moon", moon.toFixed(3));
    const shape = discPath(moon);
    for (const path of shapes) if (path.getAttribute("d") !== shape) path.setAttribute("d", shape);
    write(root, "--xpui-daylight-disc", cssOf(mixed(mixed(body, WARM, 0.75 * (1 - light.height)), PALE, moon)));
    // the higher the light, the more of one colour the sky is
    const spread = 0.5 * (light.body === "sun" ? (1 - light.height) ** 1.5 : 1);
    write(root, "--xpui-daylight-low", cssOf(skyAt(minute, 0.5 - spread)));
    write(root, "--xpui-daylight-sky", cssOf(skyAt(minute, 0.5)));
    write(root, "--xpui-daylight-high", cssOf(skyAt(minute, 0.5 + spread)));
    if (name.textContent !== nameOf(minute)) name.textContent = nameOf(minute);
    if (clock.textContent !== clockOf(minute)) clock.textContent = clockOf(minute);
    const says = `${nameOf(minute)}, ${clockOf(minute)}`;
    if (input.getAttribute("aria-valuetext") !== says) input.setAttribute("aria-valuetext", says);
    input.value = String(Math.round(minute));
    if (isStill && !held) rest();
  }

  /** What fades from colour to colour by itself would run after the sun. It doesn't while that moves. */
  function go(): void {
    target.setAttribute("data-xpui-turning", "");
  }
  function rest(): void {
    void page.defaultView!.getComputedStyle(target).color;
    target.removeAttribute("data-xpui-turning");
  }
  function tell(): void {
    const minute = goal ?? moves.now.minute;
    root.dispatchEvent(new CustomEvent(events.change, { bubbles: true, detail: { minute: Math.round(minute), look: isNight(minute) ? "dark" : "light" } }));
  }

  /** Goes there, with the whole evening on its way, from where it is and at the speed it has. With less movement it is there at once. */
  function set(to: number, spring = springs.glide): void {
    if (!Number.isFinite(to)) return;
    passing = undefined;
    goal = clamp(to, FIRST, LAST);
    go();
    // half a pixel before the end it is there
    moves.to({ minute: goal }, spring, { minute: (strip.clientWidth - disc.clientWidth) / (LAST - FIRST) });
    if (moves.now.minute === goal) draw();
    tell();
  }

  /** Shows what it does: one slow pass from an hour to another. Any hand stops it where it is. With less movement it plays nothing. */
  function pass(from: number, to: number, seconds = 7): void {
    if (motion.reduced || held) return;
    const [first, last] = [clamp(from, FIRST, LAST), clamp(to, FIRST, LAST)];
    const run = (passing = {});
    let gone = 0;
    goal = undefined;
    [nightGoal, lampGoal] = [isNight(first) ? 1 : 0, lampAt(first)];
    go();
    moves.set({ minute: first, dark: nightGoal, lamp: lampGoal });
    everyFrame((passed) => {
      if (passing !== run) return false;
      gone += passed;
      const share = Math.min(1, gone / seconds);
      if (share === 1) [goal, passing] = [last, undefined];
      moves.set({ minute: share === 1 ? last : first + (last - first) * smooth(share) });
      return share < 1;
    }, signal);
  }
  /** It stays where it is now. */
  function stop(): void {
    if (!passing) return;
    passing = undefined;
    goal = moves.now.minute;
    draw();
  }
  for (const type of ["pointerdown", "keydown", "wheel"]) page.addEventListener(type, stop, { signal, capture: true, passive: true });

  const minuteAt = (x: number): number => {
    const { left, width, grip } = held!;
    const radius = disc.getBoundingClientRect().width / 2; // as it is on the screen, also where the page is zoomed
    return clamp(FIRST + ((x - grip - left - radius) / (width - 2 * radius)) * (LAST - FIRST), FIRST, LAST);
  };
  strip.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || held || input.disabled) return;
    const [box, sun] = [strip.getBoundingClientRect(), disc.getBoundingClientRect()];
    const middle = sun.left + sun.width / 2;
    const onDisc = Math.abs(event.clientX - middle) <= Math.max(22, sun.width / 2 + 4);
    held = { id: event.pointerId, x: event.clientX, grip: onDisc ? event.clientX - middle : 0, onDisc, moved: false, left: box.left, width: box.width };
    root.setAttribute("data-xpui-held", "");
  }, { signal });
  page.addEventListener("pointermove", (event) => {
    if (event.pointerId !== held?.id) return;
    if (!held.moved) {
      if (Math.abs(event.clientX - held.x) < SLACK) return;
      held.moved = true;
      strip.setPointerCapture(held.id);
    }
    const isDrawing = wanted !== undefined;
    wanted = minuteAt(event.clientX);
    if (isDrawing) return;
    goal = undefined;
    go();
    everyFrame(() => {
      if (wanted === undefined) return false;
      const isLast = wanted === moves.now.minute;
      if (isLast) draw(true);
      else moves.set({ minute: wanted });
      if (isLast) wanted = undefined;
      return !isLast;
    }, signal);
  }, { signal });
  const release = (event: PointerEvent): void => {
    if (event.pointerId !== held?.id) return;
    const { moved, onDisc } = held;
    const there = minuteAt(event.clientX);
    held = undefined;
    root.removeAttribute("data-xpui-held");
    if (moved) {
      goal = wanted ?? moves.now.minute;
      wanted = undefined;
      moves.set({ minute: goal });
      tell();
    } else if (event.type === "pointerup") {
      if (onDisc) set(isNight(goal ?? moves.now.minute) ? options.day : options.night, EVENING);
      else set(there);
    }
  };
  page.addEventListener("pointerup", release, { signal });
  page.addEventListener("pointercancel", release, { signal });
  // the strip is all label: a press on it gives the input the focus, and the browser must not read a place from it
  strip.addEventListener("click", () => input.focus({ preventScroll: true, focusVisible: false } as FocusOptions), { signal });

  input.addEventListener("keydown", (event) => {
    const now = goal ?? moves.now.minute;
    const steps: Readonly<Record<string, number>> = { ArrowRight: now + 10, ArrowUp: now + 10, ArrowLeft: now - 10, ArrowDown: now - 10, PageUp: now + 60, PageDown: now - 60, Home: FIRST, End: LAST };
    const to = steps[event.key];
    if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    set(to, event.key.startsWith("Arrow") ? springs.track : undefined);
  }, { signal });
  // a screen reader moves the input itself
  input.addEventListener("input", () => set(Number(input.value)), { signal });
  motion.onChange((reduced) => void (reduced && stop()));

  draw();
  signal.addEventListener("abort", () => {
    target.removeAttribute("data-xpui-turning");
    if (target.getAttribute(LIGHTS) === mine) target.removeAttribute(LIGHTS);
    for (const [attribute, was] of found) was === null ? target.removeAttribute(attribute) : target.setAttribute(attribute, was);
    for (const [place, properties] of written) for (const property of properties.keys()) place.style.removeProperty(property);
    page.adoptedStyleSheets = page.adoptedStyleSheets.filter((one) => one !== sheet);
  });

  return {
    /** The minute it stands at, or is on its way to. */
    minute: (): number => Math.round(goal ?? moves.now.minute),
    set: (to: number): void => set(to),
    pass,
  };
});
