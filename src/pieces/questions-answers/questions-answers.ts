import { createSprings } from "../../behaviours/springs.ts";
import { createTurn } from "../../behaviours/turn.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring, springLimits } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";

/** `level`: the heading each question stands in, from 1 to 6. The page writes it as `data-xpui-level`. */
export const defaults = { level: 3 };

/** On the root after a question was opened or shut: `detail.index`, from 0, or -1 when none is open. */
export const OPENED = "xpui-questions-answers-open";

const P = "xpui-questions-answers";
const FILL = `--${P}-fill`;

/** Where the focus goes from a question on a key, or `undefined` for a key that is not ours. It moves the focus only, and does not wrap. */
export function nextQuestion(key: string, at: number, count: number): number | undefined {
  const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: count - 1 }[key];
  return to === undefined ? undefined : Math.min(count - 1, Math.max(0, to));
}

/**
 * The share of the stage the wall has to cover before the stage may change its answer: it has passed the farthest letter, which
 * stands `far` pixels from the stage's edge at the list, by one pixel. `width` is the stage's.
 */
export const passesAt = (width: number, far: number): number => (width > 0 && Number.isFinite(far) ? Math.min(1, (far + 1) / width) : 1);

/** The wall's way home, the stiffest spring there is: the words nearest the list are under it from the start of its pass to the end. */
export const HOME = defineSpring(springLimits.stiffness.max, 1);

const two = (n: number): string => String(n).padStart(2, "0");

interface Part {
  readonly details: HTMLDetailsElement;
  readonly summary: HTMLElement | undefined;
  /** What the details and its summary held, in order, so that destroy() puts back exactly that. */
  readonly held: readonly ChildNode[];
  readonly asked: readonly ChildNode[];
  readonly heading: HTMLElement;
  readonly button: HTMLElement;
  readonly region: HTMLElement;
}

let made = 0;

/**
 * A list of questions; each one's row is the button. Pressed, its row fills with the one color out of the short tab at its end, and
 * the row that was lit shuts back into its own tab. In a narrow piece the answer opens under its question, a hard edge at its foot
 * uncovering words that already stand in place, and the page keeps the pressed row where it was. In a wide one the answers stand
 * on a stage beside the list: the color runs out of the lit row across the stage as one hard wall, carrying the new answer, the
 * stage changes under it, and the color goes home. Which one it is follows the piece's own width, through its stylesheet.
 *
 * Without a script it is the browser's own `details` and `summary`, and destroy() puts them back.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView;
  const frame = root.querySelector<HTMLElement>(`.${P}__frame`);
  const items = frame ? ([...frame.children].filter((element) => element.localName === "details") as HTMLDetailsElement[]) : [];
  if (!frame || items.length === 0) return { open: (_index: number): void => {}, close: (): void => {}, opened: (): number => -1 };

  const count = items.length;
  const level = Number.isInteger(options.level) && options.level >= 1 && options.level <= 6 ? options.level : defaults.level;
  /** Closed answers are hidden until found where the browser can find words in them, and plainly hidden where it cannot. */
  const closed = "onbeforematch" in root ? "until-found" : "";
  const key = `${P}-${++made}`;
  const make = (tag: string, name?: string): HTMLElement => {
    const element = page.createElement(tag);
    if (name) element.className = `${P}__${name}`;
    return element;
  };

  // each details becomes a heading with a button, and a region: the summary's words go into the button, the rest into the region
  const parts: Part[] = items.map((details, i) => {
    const summary = [...details.children].find((element) => element.localName === "summary") as HTMLElement | undefined;
    const held = [...details.childNodes];
    const asked = summary ? [...summary.childNodes] : [];
    const question = ((summary?.querySelector(`.${P}__text`) ?? summary)?.textContent ?? "").trim(); // read before its words move
    const heading = make(`h${level}`, "heading");
    const button = make("button", "question");
    const region = make("div", "region");
    button.setAttribute("type", "button");
    button.id = `${key}-question-${i}`;
    region.id = `${key}-answer-${i}`;
    button.setAttribute("aria-controls", region.id);
    region.setAttribute("role", "region");
    region.setAttribute("aria-labelledby", button.id);
    // the color's own copy of the words, cut by its edge. Never read
    const fill = make("span", "fill");
    fill.setAttribute("aria-hidden", "true");
    fill.append(...asked.map((node) => node.cloneNode(true)));
    button.append(...asked, make("span", "tab"), fill);
    heading.append(button);
    // on a wide stage the answer stands under its number and its question again. Never read: the region is named by the button
    const head = make("div", "head");
    head.setAttribute("aria-hidden", "true");
    const number = make("p", "count");
    const of = make("bdi");
    of.textContent = `${two(i + 1)} of ${two(count)}`;
    number.append(of);
    const title = make("p", "asked");
    title.textContent = question;
    head.append(number, title);
    region.append(head, ...held.filter((node) => node !== summary));
    details.after(heading);
    heading.after(region);
    details.remove();
    return { details, summary, held, asked, heading, button, region };
  });

  // the wall: every answer again, in the color's ink, stacked where the real ones stand. It also gives the stage the height of the longest
  const wall = make("div", "wall");
  wall.setAttribute("aria-hidden", "true");
  wall.inert = true;
  const copies = parts.map(({ region }) => {
    const copy = region.cloneNode(true) as HTMLElement;
    for (const name of ["id", "role", "aria-labelledby", "hidden"]) copy.removeAttribute(name);
    for (const named of copy.querySelectorAll("[id]")) named.removeAttribute("id");
    wall.append(copy);
    return copy;
  });
  frame.append(wall);
  const styled = frame.hasAttribute("style");
  frame.style.setProperty(`--${P}-count`, String(count));
  root.setAttribute("data-xpui-on", "");

  const buttons = parts.map(({ button }) => button);
  const regions = parts.map(({ region }) => region);
  /** Open: aria-expanded. `shown` is the answer on a wide stage, `carried` the one on the wall. */
  let lit = items.findIndex((details) => details.open);
  let shown = lit;
  let carried = lit;
  const isWide = (): boolean => view?.getComputedStyle(frame).getPropertyValue(`--${P}-wide`).trim() === "1";
  let wide = isWide();
  /** The height of each answer's words, measured when it begins to open or shut. */
  const full = parts.map(() => 0);
  /** The row that was pressed in a narrow piece, and where it stood: the page keeps it there while the answers above it move. */
  let anchor: { readonly button: HTMLElement; readonly top: number } | undefined;

  /** What each row's fill was last drawn at: nothing yet. */
  const fills = parts.map(() => Number.NaN);
  const start = Object.fromEntries(parts.flatMap((_, i) => [[`f${i}`, Number(i === lit)], [`h${i}`, Number(i === lit)]]));
  const at = (now: Readonly<Record<string, number>>, name: string, i: number): number => now[`${name}${i}`] ?? 0;
  const resting = (now: Readonly<Record<string, number>>): boolean => parts.every((_, i) => at(now, "f", i) === Number(i === lit) && at(now, "h", i) === Number(i === lit));

  function hide(element: HTMLElement, on: boolean): void {
    if (!on) element.removeAttribute("hidden");
    else if (element.getAttribute("hidden") !== closed) element.setAttribute("hidden", closed);
  }
  function draw(now: Readonly<Record<string, number>>): void {
    parts.forEach(({ button, region }, i) => {
      const f = at(now, "f", i);
      if (f !== fills[i]) button.style.setProperty(FILL, String((fills[i] = f)));
      button.toggleAttribute("data-xpui-fill", f > 0);
      const h = at(now, "h", i);
      const open = wide ? i === shown : i === lit || h > 0;
      hide(region, !open);
      // whole pixels: the edge at the foot is hard on the screen, and the page under a pressed row moves by whole pixels as its scroll does
      if (!wide && open && h < 1) region.style.setProperty("height", `${Math.round(h * full[i]!)}px`);
      else region.style.removeProperty("height");
    });
    copies.forEach((copy, i) => copy.toggleAttribute("data-xpui-shown", i === carried));
    if (anchor && !wide) {
      const by = anchor.button.getBoundingClientRect().top - anchor.top;
      if (Math.abs(by) >= 0.5) view?.scrollBy?.({ top: by, behavior: "instant" });
    }
    if (resting(now)) anchor = undefined;
  }
  const moving = createSprings({ root, motion, signal }, start, draw);
  const sync = (): void => draw(moving.now);
  const ends = (): Record<string, number> => Object.fromEntries(parts.flatMap((_, i) => [[`f${i}`, Number(i === lit)], [`h${i}`, Number(i === lit)]]));

  /** The farthest letter of an answer from the stage's edge at the list: its parts are only as wide as their longest line. */
  function farOf(region: HTMLElement): number {
    const inside = [...region.children] as HTMLElement[];
    if (inside.length === 0) return Number.NaN;
    if (view?.getComputedStyle(region).direction === "rtl") return region.offsetWidth - Math.min(...inside.map((part) => part.offsetLeft));
    return Math.max(...inside.map((part) => part.offsetLeft + part.offsetWidth));
  }
  let stage = 0;
  // the stage changes its answer only while the color covers every letter of it, and the wall its own only while it is home
  const turn = createTurn({ root, motion, signal }, {
    property: `--${P}-wall`,
    spring: springs.touch,
    home: HOME,
    // layout pixels, as offsetLeft is: a scaled parent changes what getBoundingClientRect says, not these
    width: () => (stage = wall.offsetWidth || 0),
    // with nothing on the stage the wall goes all the way, so that the new answer is uncovered by the edge and never just appears
    covered: () => (shown < 0 ? 1 : passesAt(stage, farOf(regions[shown]!))),
    begin: () => ((carried = lit), sync()),
    // the stage takes the answer the wall carries, so the words match across its edge; a newer choice makes another pass
    swap: () => ((shown = carried), sync()),
    due: () => lit !== shown,
  });

  /** Everything where it ends, at once: the width changed under a movement, or the browser found words in a closed answer. */
  function settle(): void {
    turn.stop();
    shown = carried = lit;
    anchor = undefined;
    moving.set(ends());
  }

  function tell(): void {
    root.dispatchEvent(new CustomEvent(OPENED, { bubbles: true, detail: { index: lit } }));
  }

  /** Opens the question `to`, or shuts all with -1. */
  function change(to: number, atOnce = false): void {
    if (to === lit) return;
    const mode = isWide();
    if (mode !== wide) ((wide = mode), settle());
    const was = lit;
    lit = to;
    buttons.forEach((button, i) => button.setAttribute("aria-expanded", String(i === lit)));
    if (atOnce) return settle(), tell();
    // each runs until less than half a pixel is left: a row's fill by its width, an answer by its height
    const px = (): Record<string, number> => Object.fromEntries(parts.flatMap((_, i) => [[`f${i}`, buttons[i]!.offsetWidth || 1], [`h${i}`, full[i] || 1]]));
    if (wide) {
      moving.set(Object.fromEntries(parts.map((_, i) => [`h${i}`, Number(i === lit)])));
      moving.to(ends(), springs.touch, px());
      turn.cover();
    } else {
      shown = carried = lit;
      // the height of the words, read with no height of ours on them, and put back before anything is drawn
      for (const i of [was, lit].filter((one) => one >= 0)) {
        regions[i]!.removeAttribute("hidden");
        regions[i]!.style.removeProperty("height");
        full[i] = regions[i]!.offsetHeight;
      }
      sync(); // the new answer is in the page from now on, at the height it has: none yet
      const pressed = buttons[lit >= 0 ? lit : was]!;
      anchor = { button: pressed, top: pressed.getBoundingClientRect().top };
      moving.to(ends(), springs.touch, px());
    }
    tell();
  }

  frame.addEventListener(
    "click",
    (event) => {
      const i = buttons.indexOf((event.target as Element).closest?.(`.${P}__question`) as HTMLElement);
      if (i < 0) return;
      // narrow, the open one shuts again; wide, the stage keeps its answer
      if (i !== lit) change(i);
      else if (!isWide()) change(-1);
    },
    { signal },
  );
  frame.addEventListener(
    "keydown",
    (event) => {
      const i = buttons.indexOf(event.target as HTMLElement);
      if (i < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
      // a key held down from before does not shut what it opened
      if (event.key === "Enter" && event.repeat) return event.preventDefault();
      const to = nextQuestion(event.key, i, count);
      if (to === undefined) return;
      event.preventDefault();
      buttons[to]!.focus();
    },
    { signal },
  );
  // find in page: the browser opens the answer it found words in, and it is open at once
  frame.addEventListener(
    "beforematch",
    (event) => {
      const i = regions.indexOf(event.target as HTMLElement);
      if (i === lit) settle(); // open already, on its way onto the stage: there at once
      else if (i >= 0) change(i, true);
    },
    { signal, capture: true },
  );
  // the reader scrolls: the page is theirs
  const drop = (): void => void (anchor = undefined);
  view?.addEventListener("wheel", drop, { signal, passive: true });
  view?.addEventListener("touchmove", drop, { signal, passive: true });

  // a new width may change narrow into wide: what was moving is put where it ends. At rest nothing is done
  let width = frame.clientWidth;
  const Watcher = view?.ResizeObserver;
  const sized =
    Watcher &&
    new Watcher(() => {
      const [was, mode] = [width, isWide()];
      width = frame.clientWidth;
      if (mode !== wide || (width !== was && (!resting(moving.now) || turn.busy()))) ((wide = mode), settle());
    });
  sized?.observe(frame);

  buttons.forEach((button, i) => button.setAttribute("aria-expanded", String(i === lit)));
  sync();

  signal.addEventListener("abort", () => {
    sized?.disconnect();
    wall.remove();
    parts.forEach(({ details, summary, held, asked, heading, region }, i) => {
      summary?.replaceChildren(...asked);
      details.replaceChildren(...held);
      details.open = i === lit; // the reader's choice stays, as the browser keeps it
      heading.after(details);
      heading.remove();
      region.remove();
    });
    frame.style.removeProperty(`--${P}-count`);
    if (!styled && frame.getAttribute("style") === "") frame.removeAttribute("style");
    root.removeAttribute("data-xpui-on");
  });

  return {
    /** Opens a question, from 0, as a press on it would. One that is open stays open; one out of range does nothing. */
    open(index: number): void {
      const i = Math.round(index);
      if (Number.isFinite(i) && i >= 0 && i < count) change(i);
    },
    /** Shuts the open question. */
    close: (): void => change(-1),
    /** The open question, from 0, or -1. */
    opened: (): number => lit,
  };
});
