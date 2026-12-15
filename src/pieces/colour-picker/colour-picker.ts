import { createCopies } from "../../behaviours/copies.ts";
import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { contrast, type Color } from "../../behaviours/sky.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { FINGER_MS } from "../../behaviours/touch.ts";
import { createMount, isByKey } from "../../core/runtime/index.ts";
import type { Spring } from "../../core/spring.ts";
import { springs, times } from "../../tokens/motion.ts";
import { mount as button } from "../button/button.ts";
import { defaults as copyDefaults } from "../copy-button/copy-button.ts";
import { mount as field } from "../text-input/text-input.ts";
import { boundary, bytes, clamp, isDark, parse, READS, rest, valueOf, type Ink } from "./colour.ts";
import { createFan, inkOf, stripOf, type Paints, type Place } from "./fan.ts";
import { eyedropper, palette, prepare } from "./parts.ts";

export const defaults = {};
export const CHANGE = "xpui-colour-picker-change";
/** Pixels from the cut where the hand rests on its readable side, and how far it has to pull to cross. */
const REST = 4;
/** The same at grey, as a share of the way to full strength, and at the edge of the fold, in degrees: full strength is easy to hit without another hue. */
const GREY = 0.04, EDGE = 2;
/** Pixels that the sample goes ahead of a finger that drags, so that both it and the cut are seen. Where it stands is always the colour. */
const AHEAD = 36;

export const mount = createMount(defaults, (context) => {
  const { root, signal } = context, view = root.ownerDocument.defaultView!;
  const { input, get } = prepare(root, signal);
  const paper = get<HTMLCanvasElement>(".xpui-colour-picker__paper"), fan = createFan(paper);
  const sample = get(".xpui-colour-picker__sample"), number = get(".xpui-colour-picker__number"), fails = get(".xpui-colour-picker__fails"), said = get(".xpui-colour-picker__said"), ground = get(".xpui-colour-picker__ground");
  const ranges = { h: get<HTMLInputElement>('[aria-label="Hue"]'), s: get<HTMLInputElement>('[aria-label="Strength"]'), l: get<HTMLInputElement>('[aria-label="Lightness"]') };
  const original = input.getAttribute("value")!;
  /** The half of the fold where the sample is. Grey lies between both, so it has to be remembered. */
  let side = 1;
  const placeOf = ({ h, s, l }: Ink): Place => ({ h, p: (side * s) / 100, l });
  let first = parse(original, { h: 0, s: 0, l: 0 })!, target = placeOf(first);
  let paints: Paints = { ground: [255, 255, 255], ring: "", focus: "none" };
  let told = original, edited = false, pristine = input.value === original, near = -1;
  /** Typed or picked, the code stands there at once and the fan goes to it. By hand the code goes along with the fan. */
  let follows = true;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const ratio = (ink: Ink): number => contrast(bytes(ink), paints.ground);
  /** A ratio just under it never rounds up to a pass. */
  const figure = (n: number): string => (n < READS ? Math.min(n, READS - 0.1) : n).toFixed(1);
  const pale = (): string => (isDark(paints.ground) ? "too dark" : "too pale");
  function tell(ink: Ink): void {
    const n = ratio(ink), shown = `${figure(n)} to 1`;
    if (number.textContent !== shown) number.textContent = shown;
    if (fails.textContent !== pale()) fails.textContent = pale();
    root.toggleAttribute("data-xpui-fails", n < READS);
  }
  const moving = createSprings(context, { ...target, away: 0, held: 0, peek: 0 }, ({ held, peek }) => {
    const here = shown();
    fan.draw({ ...here, held, peek, near }, paints);
    const ink = inkOf(follows ? here : target), value = valueOf(ink);
    sample.style.color = value;
    if (edited) return;
    if (input.value !== value) input.value = value;
    tell(ink);
  });
  /** Where the sample was when the hand came down. */
  let came: Place = target;
  /** Where it is seen: with the hand, but for what is left of the way to it. That way closes on a spring, wherever the hand goes meanwhile. */
  function shown(): Place {
    const { h, p, l, away } = moving.now;
    return { h: h + away * (came.h - h), p: p + away * (came.p - p), l: l + away * (came.l - l) };
  }
  const redraw = (): void => moving.set({});

  /** Says what is chosen now, everywhere but in the fan. */
  function choose(place: Place, isByHand: boolean): void {
    target = place;
    follows = isByHand;
    if (place.p) side = Math.sign(place.p);
    const ink = inkOf(place);
    for (const axis of ["h", "s", "l"] as const) ranges[axis].value = String(Math.round(ink[axis]));
  }
  function show(place: Place, spring: Spring | undefined, isByHand = true): void {
    if (signal.aborted) return;
    choose(place, isByHand);
    if (!spring) return moving.set({ ...place, away: 0 });
    if (moving.now.away) moving.set({ ...shown(), away: 0 });
    moving.to({ ...place }, spring, { h: 1.2, p: 60, l: fan.step });
  }
  function commit(): void {
    const ink = inkOf(target), value = valueOf(ink);
    if (value === told) return;
    told = value;
    clearTimeout(timer);
    timer = setTimeout(() => { said.textContent = `${value}. ${figure(ratio(ink))} to 1, ${ratio(ink) < READS ? pale() : "readable"}`; }, times.reveal);
    root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { value } }));
  }

  // ---- the code
  function judge(): void {
    if (!edited) return;
    const next = input.value.trim() ? parse(input.value, inkOf(target)) : inkOf(target);
    if (!next) return void (!input.hasAttribute("aria-invalid") && text.check());
    edited = false;
    text.setWrong();
    show(placeOf(next), springs.glide, false);
    redraw();
    commit();
  }
  input.addEventListener("input", () => {
    clearTimeout(timer);
    pristine = false;
    edited = true;
    const next = parse(input.value, inkOf(target));
    input.setCustomValidity(input.value.trim() && !next ? input.getAttribute("data-xpui-wrong")! : "");
    if (next) tell(next);
  }, { signal });
  input.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.isComposing) judge(); }, { signal });
  const text = field(get(".xpui-text-input"));
  for (const name of ["change", "blur"]) input.addEventListener(name, judge, { signal });

  // ---- the keyboard
  for (const axis of ["h", "s", "l"] as const) {
    const range = ranges[axis], focus = (on: boolean): void => {
      paints = { ...paints, focus: on && isByKey(range) ? (axis === "h" ? "hue" : "shade") : "none" };
      redraw();
    };
    range.addEventListener("input", () => {
      pristine = false;
      show(placeOf({ ...inkOf(target), [axis]: Number(range.value) }), springs.track);
      commit();
    }, { signal });
    range.addEventListener("focus", () => focus(true), { signal });
    range.addEventListener("keydown", () => { if (paints.focus === "none") focus(true); }, { signal });
    range.addEventListener("blur", () => focus(false), { signal });
  }

  // ---- the hand
  interface Hand { readonly id: number; readonly start: Place; move(event: PointerEvent): void }
  let hand: Hand | undefined, finger: ReturnType<typeof setTimeout> | undefined;
  const stage = get(".xpui-colour-picker__fan");
  const peek = (strip: number): void => {
    if (strip === near) return;
    near = strip;
    if (strip < 0) return moving.set({ peek: 0 });
    moving.set({ peek: 0 });
    moving.to({ peek: 1 }, springs.touch, { peek: 8 });
  };
  stage.addEventListener("pointerdown", (event) => {
    if (hand || event.button || !event.isPrimary || event.ctrlKey) return;
    const begin = pointIn(stage, event), box = stage.getBoundingClientRect(), zoom = begin.width / box.width || 1;
    const { a, r } = fan.point(begin.x, begin.y);
    if (!fan.hits(r)) return;
    judge();
    const isTouch = event.pointerType === "touch", start = target;
    /** The hue where the hand came in. Only past the fold's edge does it change. */
    const open = shown().h;
    /** The edge that the hand has, -1 or 1. From then on the fan turns with it, both ways. 0: it is inside the fold. */
    let edge = Math.abs(fan.past(a, open)) < EDGE ? 0 : Math.sign(fan.past(a, open));
    const isPress = edge !== 0;
    let far = 0, pace: Spring | undefined;
    const move = (at: PointerEvent): void => {
      clearTimeout(finger);
      pristine = false;
      const [x, y] = [begin.x + (at.clientX - event.clientX) * zoom, begin.y + (at.clientY - event.clientY) * zoom];
      far = Math.max(far, Math.hypot(x - begin.x, y - begin.y) - 4);
      const { a, r } = fan.point(x, y), past = fan.past(a, open);
      if (Math.abs(past) >= 2 * EDGE) edge ||= Math.sign(past);
      const h = edge ? fan.opens(a, edge) : clamp(open + fan.hues(rest(past, EDGE)), 360);
      const p = rest(fan.within(a, h), GREY), s = 100 * Math.abs(p), l = fan.lightness(r + (isTouch ? Math.min(far, AHEAD) : 0));
      const cut = boundary(h, s, paints.ground), isNear = Math.abs(l - cut) * fan.step < 2 * REST;
      const to = isNear ? boundary(h, s, paints.ground, true) : l;
      // after a press on a strip the sample crosses the grey on its way to the hand: the code is there before it
      const place = { h, p, l: to + rest(l - to, REST / fan.step) }, next = isPress && far <= 0 ? springs.glide : springs.track;
      choose(place, !isPress);
      if (!pace) came = shown();
      moving.set(pace ? place : { ...place, away: 1 });
      if (pace !== next) moving.to({ away: 0 }, (pace = next), { away: 400 });
    };
    try { stage.setPointerCapture(event.pointerId); } catch { return; }
    hand = { id: event.pointerId, start, move };
    peek(-1);
    moving.to({ held: 1 }, springs.touch, { held: 3 });
    if (isTouch) finger = setTimeout(move, FINGER_MS, event);
    else move(event);
  }, { signal });
  stage.addEventListener("pointermove", (event) => {
    if (hand) { if (hand.id === event.pointerId) hand.move(event); return; }
    if (event.pointerType === "touch") return;
    const { x, y } = pointIn(stage, event), { a, r } = fan.point(x, y), past = fan.past(a, shown().h);
    peek(past && fan.hits(r) ? stripOf(fan.opens(a, past)) : -1);
  }, { signal });
  stage.addEventListener("pointerleave", () => { if (!hand) peek(-1); }, { signal });
  for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    stage.addEventListener(end, (event) => {
      if (hand?.id !== event.pointerId) return;
      clearTimeout(finger);
      const { start, move } = hand;
      if (end === "pointerup") move(event);
      hand = undefined;
      if (end === "pointerup") commit();
      else show(start, springs.turn);
      moving.to({ held: 0 }, springs.touch, { held: 3 });
    }, { signal });
  }

  // ---- its buttons
  const copy = get(".xpui-copies"), shows = button(copy, copyDefaults), refused = "Copy failed, try by hand.";
  createCopies(context, {
    button: copy, shows, text: () => valueOf(inkOf(target)), holdMs: copyDefaults.holdMs, said: get(".xpui-copy-button__said"),
    words: { copied: "Copied", refused },
    refused: () => { if (!edited) input.select(); },
  });
  eyedropper(get(".xpui-colour-picker__drop"), signal, (value) => {
    const ink = value && parse(value, inkOf(target));
    if (!ink) return void (said.textContent = "Pick failed, type the hex code.");
    pristine = false;
    show(placeOf(ink), springs.glide, false);
    commit();
  });

  function reset(): void {
    if (signal.aborted) return;
    clearTimeout(timer);
    clearTimeout(finger);
    hand = undefined;
    said.textContent = "";
    [pristine, edited, told] = [true, false, valueOf(first)];
    input.setCustomValidity("");
    text.setWrong();
    side = 1;
    show(placeOf(first), undefined);
  }
  const measure = (): void => { if (fan.measure(view.devicePixelRatio || 1)) redraw(); };
  let look = (): void => {};
  const sizes = new view.ResizeObserver(() => { measure(); look(); });
  sizes.observe(paper);
  sizes.observe(ground);
  view.addEventListener("resize", measure, { signal }); // a zoom changes the density and sometimes nothing else
  look = palette(root, ground, signal, (behind: Color, ring, accent) => {
    paints = { ...paints, ground: behind, ring };
    first = parse(accent ?? original, first) ?? first;
    fan.measure(view.devicePixelRatio || 1);
    if (pristine) return reset();
    redraw();
    // a code that is typed and not yet taken has its number too
    const typed = edited && parse(input.value, inkOf(target));
    if (typed) tell(typed);
  });
  const restore = (): void => {
    if (input.value === valueOf(inkOf(target))) return;
    [edited, pristine] = [true, false];
    judge();
  };
  restore();
  onReset(root, signal, () => [input], reset);
  onReturn(root, signal, restore);
  root.setAttribute("data-xpui-ready", "");
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    clearTimeout(finger);
    sizes.disconnect();
    input.setCustomValidity("");
    text.destroy();
    shows.destroy();
    root.removeAttribute("data-xpui-ready");
  });
  const turn = (h: number): void => { if (Number.isFinite(h)) show({ ...target, h: clamp(h, 360) }, undefined); };
  return { value: () => valueOf(inkOf(target)), hue: () => target.h, reset, turn, get untouched() { return pristine; } };
});
