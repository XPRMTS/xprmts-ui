import { onReset } from "../../behaviours/form-reset.ts";
import { createOpener } from "../../behaviours/opener.ts";
import type { Reason } from "../../behaviours/dismiss.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { mountFields } from "../form-field/inside.ts";
import { mount as mountNumber } from "../rolling-number/rolling-number.ts";
import { addDays, addMonths, compare, dayNumber, formatDay, fromDayNumber, fromIso, isSame, knownLocale, layoutOf, numberIn, parseTyped, sheetOf, toIso, weekdayOf, weekStartOf, wordsOf, type Ymd } from "./dates.ts";

export const defaults = {
  range: false,
  /** A language tag. Without one, the language of the page. */
  locale: "",
  /** The first day of the week, 0 for Sunday. Without one, the language's own. */
  first: -1,
  min: "",
  max: "",
  off: "",
  ask: "Choose a date",
  askFirst: "Choose the first day",
  askLast: "Now the last day",
  night: "{n} night",
  nights: "{n} nights",
  today: "Today",
  wrongShape: "Write the day as {shape}",
  closed: "This day can't be chosen",
  before: "The last day is before the first",
  /** Why a stay ends where it does, and why a typed one is refused: it never runs over a closed day. */
  stops: "{day} is closed",
  /** A stay that would run over a closed day starts again from the day that was pressed, and says so. */
  restarts: "{day} is closed: starts again {from}",
};

/** Events dispatched on the root element. */
export const events = { change: "xpui-date-picker-change" } as const;

/** Why it closed: what a layer says, or one of its own. */
export type Closed = Reason | "chosen" | "opener" | "call";

const HIGHEST = 480;
/** About how wide a day is, in pixels: so finely a movement between two of them ends. */
const CELL = 60;

const el = (view: Window, tag: string, className: string, attributes: Record<string, string> = {}): HTMLElement => {
  const made = view.document.createElement(tag);
  made.className = className;
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value);
  return made;
};

interface Cell {
  readonly day: Ymd;
  readonly wrap: HTMLElement;
  readonly button: HTMLButtonElement;
  lit: number;
}

/** The days of one row of a month, and the stay as far as it runs through them. */
interface Row {
  readonly first: number;
  readonly length: number;
  readonly nights: HTMLElement;
  shows: string;
}

interface Sheet {
  readonly element: HTMLElement;
  readonly y: number;
  readonly m: number;
  readonly cells: Map<number, Cell>;
  readonly rows: readonly Row[];
  readonly grid: HTMLElement;
}

export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const view = root.ownerDocument.defaultView!;
  const texts = Array.from(root.querySelectorAll<HTMLInputElement>(".xpui-form-field__control"));
  // the day goes with the form in a field of its own, so nobody has to read a language: it takes the name of the text, and gives it back
  const isos = texts.map((text) => {
    const iso = el(view, "input", "xpui-date-picker__iso", { type: "hidden", name: text.name }) as HTMLInputElement;
    iso.value = text.getAttribute("value") ?? ""; // what the page wrote, as `defaultValue` has it
    text.parentElement!.append(iso);
    text.removeAttribute("name");
    return iso;
  });
  const openers = Array.from(root.querySelectorAll<HTMLButtonElement>(".xpui-date-picker__opener"));
  const fieldsBox = root.querySelector<HTMLElement>(".xpui-date-picker__fields")!;
  const panel = root.querySelector<HTMLElement>(".xpui-date-picker__panel")!;
  const stage = root.querySelector<HTMLElement>(".xpui-date-picker__stage")!;
  const number = root.querySelector<HTMLElement>(".xpui-date-picker__number")!;
  const [before, after] = root.querySelectorAll<HTMLElement>(".xpui-date-picker__words") as unknown as [HTMLElement, HTMLElement];
  const said = root.querySelector<HTMLElement>(".xpui-date-picker__said")!;
  const todayButton = root.querySelector<HTMLButtonElement>(".xpui-date-picker__today")!;
  const steps = Array.from(root.querySelectorAll<HTMLButtonElement>(".xpui-date-picker__step"));
  const isRange = options.range || texts.length > 1;
  const stands = !panel.hasAttribute("popover");

  // ---- the language and the rules
  const locale = knownLocale(options.locale || root.closest("[lang]")?.getAttribute("lang") || view.navigator.language || "en");
  const layout = layoutOf(locale);
  const first = options.first >= 0 && options.first <= 6 ? options.first : weekStartOf(locale);
  const earliest = fromIso(options.min);
  const latest = fromIso(options.max);
  const offDays = new Set<number>();
  let offWeekends = false;
  for (const word of options.off.split(/\s+/)) {
    if (word === "weekends") offWeekends = true;
    const day = fromIso(word);
    if (day) offDays.add(dayNumber(day));
  }
  let extra: ((day: Ymd) => boolean) | undefined;
  const allowed = (day: Ymd): boolean =>
    !(earliest && compare(day, earliest) < 0) && !(latest && compare(day, latest) > 0) && !offDays.has(dayNumber(day)) && !(offWeekends && [0, 6].includes(weekdayOf(day))) && !(extra && !extra(day));

  const now = new Date();
  const today: Ymd = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  const longDay: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric" };

  todayButton.querySelector(".xpui-button__label, .xpui-button__text")?.replaceChildren(options.today);
  todayButton.setAttribute("aria-label", `${options.today}, ${wordsOf(today, locale, longDay)}`);

  // ---- what is chosen
  const initial = texts.map((_, i) => fromIso(isos[i]!.value));
  let chosen: (Ymd | undefined)[] = [initial[0], isRange ? initial[1] : undefined];
  let hover: Ymd | undefined; // while the last day is to be chosen, the day a stay would end on
  let stopped: Ymd | undefined; // the closed day that ends it there
  let restarted: { readonly closed: Ymd; readonly from: Ymd } | undefined; // a press over a closed day began the stay again: the first closed day it would have run over, and the day it begins from
  let shownMonth = { y: (chosen[0] ?? today).y, m: (chosen[0] ?? today).m };
  let aimed: Ymd = chosen[0] ?? today;
  const startedWith = chosen.slice();

  /** The first closed day a stay would run over, if there is one. */
  function closedBetween(from: Ymd, to: Ymd): Ymd | undefined {
    for (let n = dayNumber(from) + 1; n <= dayNumber(to); n++) if (!allowed(fromDayNumber(n))) return fromDayNumber(n);
    return undefined;
  }
  /** Where a stay from the first day ends when somebody asks for this one. */
  function endOf(a: Ymd, day: Ymd): { end?: Ymd; closed?: Ymd } {
    if (compare(day, a) <= 0) return {};
    const closed = closedBetween(a, day);
    const end = closed ? addDays(closed, -1) : day;
    return { ...(compare(end, a) > 0 && { end }), ...(closed && { closed }) };
  }

  const sayDay = (day: Ymd, short: boolean): string => wordsOf(day, locale, { day: "numeric", month: short ? "short" : "long" });

  const nightsOf = (): number => (chosen[0] && chosen[1] ? Math.max(0, dayNumber(chosen[1]) - dayNumber(chosen[0])) : 0);

  /**
   * What stands under the calendar. The number is on its own, because it turns: words before it, the number, and words after it.
   * `narrow` says it in less room: 1 with the month in short, 2 with the closed day alone where a stay begins again.
   */
  function countParts(narrow = 0): readonly [string, string?, string?] {
    const [a, b] = chosen;
    if (!isRange) return [a ? wordsOf(a, locale, longDay) : options.ask];
    if (!a) return [options.askFirst];
    const why = stopped && options.stops.replace("{day}", sayDay(stopped, narrow > 0));
    const end = b ?? hover;
    const nights = end ? dayNumber(end) - dayNumber(a) : 0;
    const restart = restarted && (narrow > 1 ? options.stops.replace("{day}", sayDay(restarted.closed, true)) : options.restarts.replace("{day}", sayDay(restarted.closed, narrow > 0)).replace("{from}", sayDay(restarted.from, narrow > 0)));
    if (nights <= 0) return [why ?? restart ?? options.askLast];
    const [first = "", last] = (nights === 1 ? options.night : options.nights).split("{n}");
    const ends = why ? `. ${why}` : "";
    return last === undefined ? [first + ends] : [first, numberIn(nights, locale), last + ends];
  }
  const countWords = (): string => countParts().join("");

  function writeFields(skip = -1): void {
    texts.forEach((text, i) => {
      const day = chosen[i];
      isos[i]!.value = day ? toIso(day) : "";
      if (i !== skip) text.value = day ? formatDay(day, locale) : "";
    });
  }

  // ---- the sheets: a month, in its own four, five or six weeks. They share one height, so every month fills it and none is taller
  const stageSprings = createSprings({ root, motion, signal }, { turn: 1 }, ({ turn }) => {
    stage.style.setProperty("--xpui-date-picker-turn", String(turn));
    if (turn < 1) return;
    for (const old of stage.querySelectorAll<HTMLElement>("[data-xpui-leaving]")) removeSheet(old);
    stage.removeAttribute("data-xpui-moving");
  });
  let sheet: Sheet;
  const sheets = new Map<HTMLElement, Sheet>();

  function removeSheet(element: HTMLElement): void {
    sheets.delete(element);
    element.remove();
  }

  function build(y: number, m: number): Sheet {
    const element = el(view, "div", "xpui-date-picker__sheet");
    const titleId = `${panel.id}-${y}-${m}`;
    element.append(el(view, "p", "xpui-date-picker__title", { id: titleId }));
    element.querySelector(".xpui-date-picker__title")!.textContent = wordsOf({ y, m, d: 1 }, locale, { month: "long", year: "numeric" });
    const week = el(view, "div", "xpui-date-picker__week", { "aria-hidden": "true" });
    for (let i = 0; i < 7; i++) week.append(Object.assign(el(view, "span", "xpui-date-picker__weekday"), { textContent: wordsOf(addDays({ y: 2026, m: 11, d: 1 }, ((first + i + 7 - weekdayOf({ y: 2026, m: 11, d: 1 })) % 7)), locale, { weekday: "short" }) }));
    const grid = el(view, "div", "xpui-date-picker__grid", { role: "grid", "aria-labelledby": titleId });
    const cells = new Map<number, Cell>();
    const days = sheetOf(y, m, first);
    const rows: Row[] = [];
    for (let r = 0; r < 6; r++) {
      const row = el(view, "div", "xpui-date-picker__row", { role: "row" });
      const week = days.slice(r * 7, r * 7 + 7);
      const own = week.filter((day) => day.m === m);
      if (!own[0]) break;
      const nights = el(view, "span", "xpui-date-picker__nights", { "aria-hidden": "true" });
      for (const [name, value] of [["row", r], ["column", week.indexOf(own[0])], ["days", own.length]] as const) nights.style.setProperty(`--xpui-date-picker-${name}`, String(value));
      rows.push({ first: dayNumber(own[0]), length: own.length, nights, shows: "" });
      grid.append(nights);
      for (const day of week) {
        if (day.m !== m) {
          row.append(el(view, "div", "xpui-date-picker__day", { role: "gridcell", "aria-hidden": "true", "data-xpui-gap": "" }));
          continue;
        }
        const wrap = el(view, "div", "xpui-date-picker__day", { role: "gridcell" });
        const button = el(view, "button", "xpui-date-picker__figure", { type: "button", tabindex: "-1", "data-xpui-day": toIso(day), "aria-label": wordsOf(day, locale, longDay) }) as HTMLButtonElement;
        button.textContent = numberIn(day.d, locale);
        wrap.append(button);
        cells.set(dayNumber(day), { day, wrap, button, lit: 0 });
        row.append(wrap);
      }
      grid.append(row);
    }
    element.style.setProperty("--xpui-date-picker-weeks", String(rows.length));
    const ghost = el(view, "span", "xpui-date-picker__pointed", { "aria-hidden": "true" });
    grid.append(ghost);
    element.append(week, grid);
    const made: Sheet = { element, y, m, cells, rows, grid };
    sheets.set(element, made);
    return made;
  }

  // ---- the stay: two numbers, and every row of every month draws its part of them

  /** Days are counted in whole numbers over all months, so a stay runs on over the end of a row and of a month. */
  const stay = createSprings({ root, motion, signal }, { start: 0, reach: 0, on: 0, sure: 0 }, () => {
    for (const each of sheets.values()) drawStay(each);
  });
  /** The ground under the pointer, where a press would begin. In cells of the sheet that is shown. */
  const pointed = createSprings({ root, motion, signal }, { x: 0, y: 0, seen: 0 }, ({ x, y, seen }) => {
    for (const [name, value] of [["x", x], ["y", y], ["seen", seen]] as const) stage.style.setProperty(`--xpui-date-picker-${name}`, String(value));
  });

  function drawStay({ rows, cells, grid }: Sheet): void {
    const { start, reach, on, sure } = stay.now;
    grid.style.setProperty("--xpui-date-picker-on", on.toFixed(3));
    grid.style.setProperty("--xpui-date-picker-sure", sure.toFixed(3));
    for (const row of rows) {
      const [from, to] = [start - row.first, reach - row.first];
      const shows = on > 0.004 && to > -1 && from < row.length ? `${from.toFixed(4)} ${to.toFixed(4)}` : "";
      if (shows === row.shows) continue;
      row.shows = shows;
      row.nights.toggleAttribute("data-xpui-shown", shows !== "");
      if (shows === "") continue;
      row.nights.style.setProperty("--xpui-date-picker-from", from.toFixed(4));
      row.nights.style.setProperty("--xpui-date-picker-to", to.toFixed(4));
    }
    // the ink of a figure goes with the ground under it, and quickly: halfway between the two inks it would be grey on blue
    for (const [n, cell] of cells) {
      const under = on * Math.max(0, 1 - Math.abs(n - start), sure * (1 - Math.abs(n - reach)));
      const lit = Math.round(Math.min(1, Math.max(0, (under - 0.4) / 0.2)) * 1000) / 1000;
      if (lit === cell.lit) continue;
      cell.lit = lit;
      cell.button.style.setProperty("--xpui-date-picker-lit", String(lit));
    }
  }

  /** Sends the stay to what is chosen, or to where somebody points. One movement: it grows, shrinks, and gathers into a new first day. */
  function move(travels = true): void {
    const [a, b] = chosen;
    const begin = a ?? b;
    if (!begin) return void stay.to({ on: 0 }, springs.track, { on: 24 });
    const start = dayNumber(begin);
    const end = a && (b ?? hover);
    const to = { start, reach: end && compare(end, begin) > 0 ? dayNumber(end) : start, on: 1, sure: b ? 1 : 0 };
    if (!travels) return void stay.set(to);
    if (stay.now.on < 0.01) stay.set({ start, reach: start, sure: 0 });
    stay.to(to, springs.follow, { start: CELL, reach: CELL, on: 24, sure: 24 });
  }

  /** Everything else that depends on what is chosen: who can be pressed, and what is said of each day. */
  function paint({ cells }: Sheet): void {
    const [a, b] = chosen;
    for (const { day, wrap, button } of cells.values()) {
      const edge = isSame(day, a) ? "start" : isSame(day, b) ? "end" : undefined;
      if (edge) wrap.setAttribute("data-xpui-edge", edge);
      else wrap.removeAttribute("data-xpui-edge");
      wrap.setAttribute("aria-selected", String(edge !== undefined));
      if (isSame(day, today)) wrap.setAttribute("aria-current", "date");
      if (allowed(day)) button.removeAttribute("aria-disabled");
      else button.setAttribute("aria-disabled", "true");
      button.tabIndex = isSame(day, aimed) ? 0 : -1;
    }
  }

  // it stands there as it is at first, and turns from then on. While there is no number it waits, unseen, at nothing
  number.querySelector(".xpui-rolling-number__said")!.textContent = countParts()[1] ?? numberIn(0, locale);
  const digits = mountNumber(number.querySelector<HTMLElement>(".xpui-rolling-number")!);

  const count = root.querySelector<HTMLElement>(".xpui-date-picker__count")!;
  /** Two lines of the count (18px each in the stylesheet) are what the foot has room for beside its button: any more and the calendar grows. */
  const FOOT_LINES = 2 * 18;
  function report(): void {
    for (let narrow = 0; narrow < 3; narrow++) {
      const [words, nights, rest = ""] = countParts(narrow);
      before.textContent = words;
      number.toggleAttribute("hidden", nights === undefined);
      digits.set(nights ?? numberIn(0, locale));
      after.textContent = rest;
      // only a sentence about a closed day is long enough to be wider than the room, and it has shorter ways to be said
      if (!stopped && !restarted) return;
      if (count.offsetHeight <= FOOT_LINES) return;
    }
  }

  function show(y: number, m: number, way = 0): void {
    if (sheet && sheet.y === y && sheet.m === m) return;
    const next = build(y, m);
    const old = sheet;
    for (const stale of stage.querySelectorAll<HTMLElement>("[data-xpui-leaving]")) removeSheet(stale);
    stage.append(next.element);
    sheet = next;
    shownMonth = { y, m };
    if (!old || way === 0 || motion.reduced) {
      if (old) removeSheet(old.element);
      stageSprings.set({ turn: 1 });
    } else {
      old.element.setAttribute("data-xpui-leaving", "");
      stage.setAttribute("data-xpui-moving", "");
      stage.style.setProperty("--xpui-date-picker-way", String(way));
      stageSprings.set({ turn: 0 });
      stageSprings.to({ turn: 1 }, springs.sheet, { turn: 320 });
    }
    point(undefined);
    paint(next);
    drawStay(next);
  }

  function goTo(day: Ymd): void {
    const way = Math.sign((day.y - shownMonth.y) * 12 + day.m - shownMonth.m);
    show(day.y, day.m, way);
  }

  function aim(day: Ymd, focus = false): void {
    aimed = day;
    goTo(day);
    for (const cell of sheet.cells.values()) cell.button.tabIndex = isSame(cell.day, aimed) ? 0 : -1;
    if (focus) sheet.cells.get(dayNumber(day))?.button.focus({ preventScroll: true });
  }

  // ---- choosing
  const emit = (): void => {
    root.dispatchEvent(new CustomEvent(events.change, { bubbles: true, detail: { start: chosen[0] ? toIso(chosen[0]) : "", end: chosen[1] ? toIso(chosen[1]) : "", nights: nightsOf() } }));
  };

  function settle(skip = -1, announce = true): void {
    writeFields(skip);
    hover = undefined;
    paint(sheet);
    move();
    report();
    if (announce) said.textContent = countWords();
    emit();
  }

  function choose(day: Ymd): void {
    if (!allowed(day)) return;
    const [a, b] = chosen;
    // what is shown is what is chosen: past a closed day that is the day before it
    const { end, closed } = isRange && a && !b ? endOf(a, day) : {};
    stopped = end && closed;
    // a stay never runs over a closed day: a press beyond one begins it again, and the foot says why
    restarted = a && !end && closed ? { closed, from: day } : undefined;
    chosen = a && end ? [a, end] : [day, undefined];
    for (const text of texts) {
      text.setCustomValidity("");
      text.removeAttribute("aria-invalid");
    }
    aimed = chosen[1] ?? day;
    point(undefined);
    settle();
    const done = !isRange || chosen[1] !== undefined;
    if (done && panel.hasAttribute("popover") && opens.isOpen) opens.close("chosen");
  }

  // ---- typing and pasting
  function wrongWords(i: number, words: string): void {
    const text = texts[i]!;
    text.setCustomValidity(words);
    if (words) text.setAttribute("data-xpui-wrong", words);
  }

  function typed(i: number, done: boolean): void {
    const text = texts[i]!;
    const words = text.value.trim();
    stopped = restarted = undefined;
    if (words === "") {
      chosen[i] = undefined;
      wrongWords(i, "");
      return void settle(i, false);
    }
    const day = parseTyped(words, layout, done);
    if (!day) {
      chosen[i] = undefined;
      wrongWords(i, options.wrongShape.replace("{shape}", layout.shape));
      return void settle(i, false);
    }
    if (!allowed(day)) {
      chosen[i] = undefined;
      wrongWords(i, options.closed);
      return void settle(i, false);
    }
    chosen[i] = day;
    wrongWords(i, "");
    const [a, b] = chosen;
    if (a && b) {
      const closed = closedBetween(a, b);
      const words = compare(b, a) <= 0 ? options.before : closed ? options.stops.replace("{day}", wordsOf(closed, locale, { day: "numeric", month: "long" })) : "";
      wrongWords(1, words);
      if (closed) [chosen[1], stopped] = [undefined, closed];
    }
    aimed = day;
    goTo(day);
    settle(i, false);
    if (done) text.value = formatDay(day, locale);
  }

  texts.forEach((text, i) => {
    text.placeholder = layout.shape;
    text.addEventListener("input", () => typed(i, false), { signal });
    text.addEventListener("change", () => typed(i, true), { signal });
  });
  mountFields(root, signal);
  mountButtons(root, signal);
  writeFields();
  texts.forEach((text) => text.setAttribute("data-xpui-ready", ""));
  for (const opener of openers) opener.hidden = false;

  onReset(root, signal, () => texts, () => {
    chosen = [startedWith[0], isRange ? startedWith[1] : undefined];
    stopped = restarted = undefined;
    for (const text of texts) {
      text.setCustomValidity("");
      text.removeAttribute("aria-invalid");
    }
    aimed = chosen[0] ?? today;
    goTo(aimed);
    settle(-1, false);
  });

  // ---- the keys of the calendar
  const shiftBy = (day: Ymd, key: string, shift: boolean): Ymd | undefined => {
    const rtl = view.getComputedStyle(root).direction === "rtl" ? -1 : 1;
    const row = (weekdayOf(day) - first + 7) % 7;
    switch (key) {
      case "ArrowLeft": return addDays(day, -rtl);
      case "ArrowRight": return addDays(day, rtl);
      case "ArrowUp": return addDays(day, -7);
      case "ArrowDown": return addDays(day, 7);
      case "Home": return addDays(day, -row);
      case "End": return addDays(day, 6 - row);
      case "PageUp": return addMonths(day, shift ? -12 : -1);
      case "PageDown": return addMonths(day, shift ? 12 : 1);
      default: return undefined;
    }
  };

  stage.addEventListener("keydown", (event) => {
    const figure = (event.target as Element).closest<HTMLButtonElement>(".xpui-date-picker__figure");
    if (!figure || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const day = fromIso(figure.getAttribute("data-xpui-day") ?? "");
    const to = day && shiftBy(day, event.key, event.shiftKey);
    if (!to) return;
    event.preventDefault();
    aim(to, true);
  }, { signal });

  stage.addEventListener("click", (event) => {
    const figure = (event.target as Element).closest<HTMLButtonElement>(".xpui-date-picker__figure");
    const day = figure && fromIso(figure.getAttribute("data-xpui-day") ?? "");
    if (day) {
      aimed = day;
      choose(day);
    }
  }, { signal });

  // while the last day is still to be chosen, the stay reaches to the day pointed at or in focus, and the count follows
  const preview = (day: Ymd | undefined): void => {
    if (!isRange || !chosen[0] || chosen[1]) return;
    const { end, closed } = day ? endOf(chosen[0], day) : {};
    if (isSame(end, hover) && isSame(closed, stopped)) return;
    [hover, stopped] = [end, closed];
    if (end || closed) restarted = undefined; // pointing at a day that reaches somewhere ends the note: pointing at the one that was pressed does not
    move();
    report();
  };
  /** The quiet ground goes where a press would begin: not where the stay itself already comes along. */
  function point(day: Ymd | undefined): void {
    const cell = day && sheet.cells.get(dayNumber(day));
    const isBegin = isSame(day, chosen[0]) || isSame(day, chosen[1]);
    if (!cell || !day || hover || isBegin || !allowed(day)) return void pointed.to({ seen: 0 }, springs.track, { seen: 24 });
    const lead = (weekdayOf({ y: sheet.y, m: sheet.m, d: 1 }) - first + 7) % 7 + day.d - 1;
    const at = { x: lead % 7, y: Math.floor(lead / 7) };
    if (pointed.now.seen < 0.01) pointed.set(at);
    pointed.to({ ...at, seen: 1 }, springs.follow, { x: CELL, y: CELL, seen: 24 });
  }
  const dayUnder = (event: Event): Ymd | undefined => fromIso((event.target as Element).closest<HTMLElement>(".xpui-date-picker__figure")?.getAttribute("data-xpui-day") ?? "");
  stage.addEventListener("pointerover", (event) => {
    const day = dayUnder(event);
    if (!day || (event as PointerEvent).pointerType === "touch") return;
    preview(day);
    point(day);
  }, { signal });
  stage.addEventListener("pointerleave", () => {
    preview(undefined);
    point(undefined);
  }, { signal });
  stage.addEventListener("focusin", (event) => {
    const day = dayUnder(event);
    if (!day) return;
    aimed = day;
    preview(day);
  }, { signal });
  stage.addEventListener("focusout", () => preview(undefined), { signal });

  for (const step of steps) {
    step.addEventListener("click", () => {
      const way = Number(step.getAttribute("data-xpui-way"));
      aimed = addMonths(aimed, way);
      goTo(aimed);
      for (const cell of sheet.cells.values()) cell.button.tabIndex = isSame(cell.day, aimed) ? 0 : -1;
    }, { signal });
  }
  todayButton.addEventListener("click", () => {
    aimed = today;
    goTo(today);
    choose(today);
  }, { signal });

  // ---- opening
  // one that stands open never closes. Its own Escape would shut it: it is heard before that one is, and that one is left out of it
  if (stands) root.addEventListener("keydown", (event) => void (event.key === "Escape" && event.stopImmediatePropagation()), { signal });
  const opens = createOpener<Closed>({ root, opener: openers[0]!, anchor: fieldsBox, panel, motion, signal }, {
    floating: { side: "below", align: "start", height: HIGHEST },
    coming: springs.touch,
    going: springs.track,
    told: (open, reason) => {
      root.dispatchEvent(new CustomEvent("xpui-date-picker-toggle", { bubbles: true, detail: { open, reason } }));
    },
  });
  root.setAttribute("data-xpui-mounted", ""); // for the stylesheet: from here on a calendar that is closed keeps its room
  if (stands) root.setAttribute("data-xpui-at", "below"); // open from the start: the stylesheet keeps the calendar out of sight until the script has made it

  for (const opener of openers) {
    opener.addEventListener("click", ({ detail }) => {
      const byKey = detail === 0;
      if (opens.isOpen && !stands) return void opens.close("opener");
      const own = chosen[openers.indexOf(opener)] ?? chosen[0];
      aimed = own ?? aimed;
      goTo(aimed);
      for (const cell of sheet.cells.values()) cell.button.tabIndex = isSame(cell.day, aimed) ? 0 : -1;
      const into = sheet.cells.get(dayNumber(aimed))?.button;
      // one that stands open is there already: the button only takes the focus into it, on the chosen day, or on today
      if (stands) return void into?.focus({ preventScroll: true, ...(!byKey && { focusVisible: false }) });
      opens.open(byKey && into ? { into } : { into: panel, showsFocus: false });
    }, { signal });
  }

  // ---- the first sheet
  sheet = build(shownMonth.y, shownMonth.m);
  stage.append(sheet.element);
  paint(sheet);
  move(false);
  report();

  // the room for the words changes with the width of the calendar: they are set again for it, a frame later. Not in the observer's own call:
  // that changes the height of what it watches, and a browser says "loop" for it. And only for a change of width, which the words can't make
  if (view.ResizeObserver) {
    let wide = panel.offsetWidth;
    let waiting = false;
    const watch = new view.ResizeObserver(() => {
      if (panel.offsetWidth === wide || waiting) return;
      wide = panel.offsetWidth;
      waiting = true;
      requestAnimationFrame(() => {
        waiting = false;
        if (!signal.aborted && (stopped || restarted)) report();
      });
    });
    watch.observe(panel);
    signal.addEventListener("abort", () => watch.disconnect());
  }

  signal.addEventListener("abort", () => {
    digits.destroy();
    root.removeAttribute("data-xpui-mounted");
    texts.forEach((text, i) => {
      text.name = isos[i]!.name;
      text.value = isos[i]!.value;
      text.removeAttribute("placeholder");
      isos[i]!.remove();
    });
  });

  return {
    get isOpen() {
      return opens.isOpen;
    },
    /** The chosen days as `2026-12-24`, or an empty text. */
    value: (): { start: string; end: string } => ({ start: chosen[0] ? toIso(chosen[0]) : "", end: chosen[1] ? toIso(chosen[1]) : "" }),
    /** Sets the days from the page, as a form that is reset does. Nothing is announced. */
    set(start?: string, end?: string): void {
      chosen = [start ? fromIso(start) : undefined, isRange && end ? fromIso(end) : undefined];
      stopped = restarted = undefined;
      aimed = chosen[0] ?? aimed;
      goTo(aimed);
      settle(-1, false);
    },
    open: (): void => opens.unfold(),
    close: (): void => void (stands || opens.close("call")),
    /** Days that can't be chosen, besides those the options name. A day that is chosen already stays. */
    disable(rule: ((day: { y: number; m: number; d: number }) => boolean) | undefined): void {
      extra = rule && ((day) => !rule(day));
      for (const each of sheets.values()) paint(each);
    },
  };
});
