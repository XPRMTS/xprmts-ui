import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { ownId, putBack } from "../../behaviours/attributes.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { pointIn } from "../../behaviours/point.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount, everyFrame } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { SHUTS, wayAt, type Lane } from "./way.ts";

export const defaults = {};
export const CHANGE = "xpui-steps-change";

/** How much wider Next gets while a pointer is near, in pixels. */
const LEANS = 5;
/** A step that shows only its number: a finger's width, and less where there are many, so that the open one keeps its name. */
const THIN = { most: 44, least: 24, leaves: 132 };
/** The place somebody pressed stays Next: this far around it, in pixels, and for a finger this long, in milliseconds. */
const STAYS = { around: 22, lets: 12, finger: 1000 };
/** Presses that follow each other this soon, in milliseconds, are one series. It runs up to the last step and never finishes. */
const SERIES_MS = 400;
/** How long a finger's tap shows the name of a step still to come. */
const READ_MS = 2000;

const COLOURS = ["ahead", "here", "behind"] as const;

export const mount = createMount(defaults, (context) => {
  const { root, signal } = context;
  const one = (name: string) => root.querySelector<HTMLElement>(`.xpui-steps__${name}`)!;
  const all = (name: string) => [...root.querySelectorAll<HTMLElement>(`.xpui-steps__${name}`)];
  const bar = one("bar"), rest = one("rest"), size = one("size"), problem = one("problem"), reason = one("reason");
  const next = root.querySelector<HTMLElement>(".xpui-steps__next");
  const back = all("back"), looks = all("look"), under = all("under");
  const parts = all("part"), steps = parts.slice(0, -1); // the one after the last step says that all is done
  const fills = parts.map((part) => COLOURS.map((colour) => part.querySelector<HTMLElement>(`[data-xpui-fill="${colour}"]`)!));
  const names = under.map((part) => part.querySelector<HTMLElement>(".xpui-steps__name")!);
  const says = parts.map((part) => [...part.querySelectorAll<HTMLElement>(".xpui-steps__says")]);
  const view = root.ownerDocument.defaultView!;
  const total = steps.length;
  const first = steps.findIndex((part) => part.hasAttribute("aria-current")) + 1;
  const initial = reason.textContent ?? "";
  const issues = steps.map((_, i) => i + 1 === first ? initial : "");
  /** There is no Next: something is missing here, or the page has its own way forward. */
  const isHeld = (step: number) => !next || !!issues[step - 1];
  const nameOf = (step: number) => names[step - 1]?.textContent ?? "";
  let current = first, read = 0, pending = "";
  let longest = 0, lengths: number[] = []; // of the names, on one line
  let lane: Lane = { steps: total, width: 1, slice: 0, cut: 0, ratio: 1, left: 0, more: steps.map(() => 0) };
  let mirrored = false;
  let pressed: number | undefined; // where in the bar somebody pressed Next and may press again
  let last = -Infinity; // when Next was last pressed, while the hand has not gone anywhere since

  const each = (name: string, on: number) => Object.fromEntries(parts.map((_, i) => [`${name}${i}`, i + 1 === on ? 1 : 0]));
  const list = (now: Readonly<Record<string, number>>, name: string) => parts.map((_, i) => now[`${name}${i}`]!);
  const travel = createSprings<string>(context, { at: first, near: 0, waits: initial ? 1 : 0, ...each("open", first), ...each("look", 0) }, draw);

  function draw(now: Readonly<Record<string, number>>): void {
    const { ground, parts: way } = wayAt(now.at!, list(now, "open"), list(now, "look"), lane, now.near! * LEANS, next ? now.waits! : 1);
    if (pending && now.at === current) {
      announce(root, pending);
      pending = "";
    }
    // past the outer edges: a browser moves a box onto whole pixels and not what cuts it
    const cutOff = (start: number, end: number) => {
      const [near, far] = [start || -1, end || -1];
      return mirrored ? `inset(-1px ${near}px -1px ${far}px)` : `inset(-1px ${far}px -1px ${near}px)`;
    };
    rest.style.clipPath = cutOff(ground, 0);
    way.forEach((part, i) => {
      // its name is pushed on by the colour that comes over it. Its number stays, as the next colour has it in the same place
      const starts = [part.word, parts[i]!.hasAttribute("data-xpui-passed") ? part.from : part.name, part.from];
      if (under[i]) starts.unshift(part.from);
      says[i]!.forEach((one, k) => { one.style.translate = `${mirrored ? -starts[k]! : starts[k]!}px 0`; });
      COLOURS.forEach((colour, k) => {
        const [start, end] = part[colour], fill = fills[i]![k]!;
        fill.toggleAttribute("data-xpui-empty", end <= start);
        if (end > start) fill.style.clipPath = cutOff(part.from + start, lane.width - part.from - end);
      });
      if (!under[i]) return;
      // a long name reaches past its part. Where there is no Next to lie over that, it goes
      under[i]!.toggleAttribute("data-xpui-empty", now.at! > i + (!next ? 0.5 : now.waits! > 0 ? SHUTS.from : 1));
      // what is written on the ground is only there where the ground is: never in a cut
      under[i]!.style.clipPath = cutOff(ground, lane.thin === undefined ? 0 : lane.width - part.from - part.width);
      names[i]!.style.clipPath = lane.thin === undefined ? "" : cutOff(0, lengths[i]! * (1 - Math.min(1, now[`look${i}`]!)));
    });
  }

  /** How many of the element's own pixels one pixel of the screen is: 2 inside a parent that is scaled to a half. */
  const own = (): number => pointIn(root, { clientX: 0, clientY: 0 }).width / (root.getBoundingClientRect().width || 1);

  /**
   * The bar itself lies on whole pixels of the screen, wherever the page has put it, or its outer edge would be a soft line.
   * The screen is where it is snapped, and its own pixels are what are written: a scaled parent does the rest.
   */
  function align({ left, right, top } = root.getBoundingClientRect()): void {
    const dots = view.devicePixelRatio || 1, by = own(), start = Math.ceil(left * dots - 0.01) / dots, end = Math.floor(right * dots + 0.01) / dots;
    bar.style.width = `${(end - start) * by}px`;
    // not by a transform: what that moves by a part of a pixel is drawn on that part of a pixel
    bar.style.left = `${(mirrored ? end - right : start - left) * by}px`;
    bar.style.top = `${(Math.round(top * dots) / dots - top) * by}px`;
  }

  /** Once per size, never on the way. */
  function measure(): void {
    // all of it in the element's own pixels. `ratio` is how many dots of the screen one of them is
    const dots = view.devicePixelRatio || 1, by = own(), ratio = dots / by, around = root.getBoundingClientRect();
    const start = Math.ceil(around.left * dots - 0.01) / dots, left = start * by, width = (Math.floor(around.right * dots + 0.01) / dots - start) * by;
    const slice = next ? Math.ceil(size.getBoundingClientRect().width * by * ratio) / ratio : 0;
    mirrored = view.getComputedStyle(root).direction === "rtl";
    align(around);
    if (slice !== lane.slice || !longest) {
      // the words have another size
      bar.setAttribute("data-xpui-measures", "");
      bar.removeAttribute("data-xpui-narrow");
      lengths = names.map((name) => name.getBoundingClientRect().width * by);
      longest = Math.max(...lengths);
      bar.removeAttribute("data-xpui-measures");
    }
    const room = (width - slice) / total;
    const thin = room >= longest + 3 ? undefined
      : Math.round(Math.min(THIN.most, Math.max(THIN.least, (width - slice - THIN.leaves) / Math.max(1, total - 1))));
    // a name is laid out for the narrowest it will have, so it never breaks in another place while its part moves
    const most = thin === undefined ? room : width - slice - (total - 1) * thin;
    const more = [...lengths.map((long) => thin === undefined ? 0 : Math.min(long, most) - 16), 0];
    lane = { steps: total, width, slice, cut: Math.round(3 * ratio) / ratio, thin, ratio, left, more };
    bar.toggleAttribute("data-xpui-narrow", thin !== undefined);
    bar.style.setProperty("--xpui-steps-wide", `${width}px`);
    bar.style.setProperty("--xpui-steps-room", `${most}px`);
    bar.style.setProperty("--xpui-steps-slice", `${slice}px`);
    bar.style.setProperty("--xpui-steps-thin", `${thin ?? 0}px`);
    place();
    draw(travel.now);
  }

  /** A step still to come has no name to show once it is the one Next opens. And what is behind has none to show. */
  const isShut = (index: number): boolean => lane.thin === undefined || index < current || (index === current && !isHeld(current));

  /** What takes a press lies where its part will be, from the first moment. */
  function place(): void {
    const focused = looks.find((spot) => spot.matches(":focus"));
    const { parts: way } = wayAt(current, list({ ...travel.now, ...each("open", current) }, "open"), list({ ...travel.now, ...each("look", read) }, "look"), lane, 0, isHeld(current) ? 1 : 0);
    way.forEach(({ from, width }, i) => {
      parts[i]!.style.setProperty("--xpui-steps-from", `${mirrored ? -from : from}px`);
      parts[i]!.style.setProperty("--xpui-steps-hit", `${width}px`);
      const spot = looks[i];
      if (!spot) return;
      // a name that is asked for lies on its own, after Next, where its part is
      spot.style.setProperty("--xpui-steps-from", `${mirrored ? -from : from}px`);
      spot.style.setProperty("--xpui-steps-hit", `${width}px`);
      spot.toggleAttribute("hidden", isShut(i));
    });
    // where the place has become wide, a name that had the focus is gone: the focus goes where show() takes it
    if (focused?.hasAttribute("hidden")) (steps[current - 1] ?? back[total - 1]!).focus({ preventScroll: true });
    const to = way[current];
    if (!next || !to) return;
    let from = to.from, end = to.from + (lane.thin === undefined ? Math.max(to.width, lane.slice) + (current < total ? lane.slice : 0) : to.width);
    if (pressed !== undefined) [from, end] = [Math.max(0, Math.min(from, pressed - STAYS.around)), Math.min(lane.width, Math.max(end, pressed + STAYS.around))];
    next.toggleAttribute("data-xpui-end", end > lane.width - 1);
    next.style.setProperty("--xpui-steps-from", `${mirrored ? -from : from}px`);
    next.style.setProperty("--xpui-steps-hit", `${end - from}px`);
  }

  function show(step: number, say: boolean, real = true): void {
    const here = steps[step - 1], issue = issues[step - 1] ?? "", done = step > total;
    const lost = say && (back.some((button, i) => i + 1 >= step && button.matches(":focus")) || ((done || !!issue) && !!next?.matches(":focus")) || looks.some((spot, i) => isShut(i) && spot.matches(":focus")));
    // a picture of another step moves no mark and no button of the real one
    if (real) steps.forEach((part, i) => {
      if (part === here) part.setAttribute("aria-current", "step");
      else part.removeAttribute("aria-current");
      if (part === here && issue && !signal.aborted) part.setAttribute("aria-describedby", problem.id);
      else part.removeAttribute("aria-describedby");
      part.toggleAttribute("data-xpui-done", i + 1 < step);
      back[i]!.toggleAttribute("hidden", i + 1 >= step);
    });
    if (next && real) {
      const word = next.getAttribute(step === total ? "data-xpui-finish" : "data-xpui-next")!;
      next.setAttribute("aria-label", step < total ? `${word}: ${nameOf(step + 1)}` : word);
      next.toggleAttribute("hidden", done || !!issue);
    }
    if (issue) {
      problem.removeAttribute("hidden");
      reason.textContent = issue;
    }
    problem.toggleAttribute("data-xpui-empty", !issue);
    // what had the focus is gone: it goes to the step you are on, which is read out then, and when all is done to the last one
    pending = say && !(lost && here) ? (done ? `All ${total} steps done.` : `${nameOf(step)}, ${step} of ${total}. ${issue}`.trim()) : "";
    if (lost) (here ?? back[total - 1]!).focus({ preventScroll: true });
  }

  /** Those that only lie on the way past show their number. */
  function move(step = current): void {
    align();
    const left = Math.round(travel.now.at!), px = lane.width;
    parts.forEach((part, i) => part.toggleAttribute("data-xpui-passed", i + 1 !== left && i + 1 !== step));
    const targets = { at: step, waits: isHeld(step) ? 1 : 0, ...each("open", step), ...each("look", read) };
    travel.to(targets, springs.sheet, Object.fromEntries(Object.keys(targets).map((name) => [name, px])));
  }
  let reading: ReturnType<typeof setTimeout> | undefined, staying: typeof reading;
  function go(step: number, issue?: string): void {
    if (signal.aborted || !Number.isInteger(step) || step < 1 || step > total + 1) return;
    if (step === current && (issue === undefined || issue.trim() === issues[step - 1])) return;
    if (issue !== undefined && step <= total) issues[step - 1] = issue.trim();
    current = step;
    read = 0;
    clearTimeout(reading);
    show(step, true);
    place();
    move();
    // Only the words changed: nothing moves, so no draw comes to say them
    if (pending && travel.now.at === current) {
      announce(root, pending);
      pending = "";
    }
  }
  function choose(step: number): void {
    const from = current;
    go(step);
    root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { step, from } }));
  }

  /** A step still to come shows its name beside its number. You stay where you are, and so does Next. */
  function look(step: number): void {
    clearTimeout(reading);
    if (read === step) return;
    read = step;
    place();
    move();
  }

  const letGo = (): void => {
    clearTimeout(staying);
    last = -Infinity;
    if (pressed === undefined) return;
    pressed = undefined;
    place();
  };

  putBack(signal, [[problem, "id"], [next, "aria-label"]]);
  ownId(problem);
  back.forEach((button, i) => {
    button.addEventListener("click", () => i + 1 < current && choose(i + 1), { signal });
  });
  looks.forEach((spot, i) => {
    spot.addEventListener("click", (event) => {
      // a key has nothing to close: the name is there as long as the focus is
      look(event.detail === 0 ? i + 1 : read === i + 1 ? 0 : i + 1);
      if (read && (event as PointerEvent).pointerType === "touch") reading = setTimeout(look, READ_MS, 0);
    }, { signal });
    spot.addEventListener("pointerleave", (event) => event.pointerType !== "touch" && look(0), { signal });
    // the focus shows the name only when it came by a key: a press does that by its click
    spot.addEventListener("focus", () => spot.matches(":focus-visible") && look(i + 1), { signal });
    spot.addEventListener("blur", () => read === i + 1 && look(0), { signal });
  });
  if (next) {
    next.addEventListener("click", (event) => {
      if (current > total || issues[current - 1]) return;
      // the browser counts a double click by the visitor's own setting. Fingers and keys it doesn't count
      const isSeries = event.detail > 1 || event.timeStamp - last < SERIES_MS;
      last = event.timeStamp;
      if (event.detail > 0) {
        // the same place takes the next press too, until the hand goes somewhere else
        const at = pointIn(bar, event);
        pressed = mirrored ? at.width - at.x : at.x;
        clearTimeout(staying);
        if ((event as PointerEvent).pointerType === "touch") staying = setTimeout(letGo, STAYS.finger);
      }
      if (current < total || !isSeries) choose(current + 1); // Finish takes a press of its own
    }, { signal });
    next.addEventListener("pointermove", (event) => {
      if (pressed === undefined) return;
      const { x, width } = pointIn(bar, event), at = mirrored ? width - x : x;
      if (Math.abs(at - pressed) > STAYS.lets) letGo();
    }, { signal });
    next.addEventListener("pointerleave", (event) => event.pointerType !== "touch" && letGo(), { signal });
    // near or pressed, all of it goes one step lighter
    const states = { near: false, held: false };
    const tint = (change: Partial<typeof states>): void => {
      Object.assign(states, change);
      bar.toggleAttribute("data-xpui-near", states.near || states.held);
    };
    onTouch(next, signal, {
      near: (near) => {
        tint({ near });
        travel.to({ near: near ? 1 : 0 }, springs.touch, { near: LEANS });
      },
      press: () => tint({ held: true }),
      release: () => tint({ held: false }),
    });
  }
  root.addEventListener("keydown", (event) => {
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault(); // one press, one step
  }, { signal });
  prepareAnnounce(context);
  show(first, false);
  root.setAttribute("data-xpui-ready", "");
  measure();
  if (view.ResizeObserver) {
    // Measuring writes to the bar and can change the height of the observed root.
    // Finish this resize delivery before laying it out again.
    let queued = false;
    const sizes = new view.ResizeObserver(() => {
      if (queued) return;
      queued = true;
      everyFrame(() => {
        queued = false;
        measure();
        return false;
      }, signal);
    });
    for (const part of [root, size]) sizes.observe(part, { box: "border-box" }); // the spacing too
    // something further up has another height now
    const page = new view.ResizeObserver(() => align());
    page.observe(root.ownerDocument.body);
    signal.addEventListener("abort", () => {
      sizes.disconnect();
      page.disconnect();
    });
  }

  signal.addEventListener("abort", () => {
    [staying, reading].forEach(clearTimeout);
    issues[first - 1] = initial;
    show(first, false);
    problem.toggleAttribute("hidden", !initial);
    reason.textContent = initial;
    for (const button of [...back, ...looks, next]) button?.setAttribute("hidden", "");
    for (const name of ["width", "left", "top"]) bar.style.removeProperty(name);
    for (const name of ["wide", "room", "slice", "thin"]) bar.style.removeProperty(`--xpui-steps-${name}`);
    for (const el of [rest, next, ...looks, ...parts, ...under, ...names, ...fills.flat(), ...says.flat()]) el?.removeAttribute("style");
    for (const el of parts) el.removeAttribute("data-xpui-passed");
    for (const el of [...under, ...fills.flat()]) el.removeAttribute("data-xpui-empty");
    for (const name of ["data-xpui-narrow", "data-xpui-near"]) bar.removeAttribute(name);
    root.removeAttribute("data-xpui-ready");
  });
  return {
    get step() { return current; },
    go,
    preview(step = current): void { show(step, false, step === current); move(step); },
  };
});
