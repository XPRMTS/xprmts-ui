import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { addDays, addMonths, dayNumber, formatDay, fromDayNumber, fromIso, knownLocale, layoutOf, numberIn, parseTyped, sheetOf, toIso, weekdayOf, weekStartOf, wordsOf, type Ymd } from "../date-picker/dates.ts";
import { mountFields } from "../form-field/inside.ts";
import { outlineOf, pathOf, placeAt, pulled, reach, ROWS, twoIn, type Corner, type Reach } from "./stretch.ts";

export const defaults = {
  /** "nights" between the days, or "days" with the first and the last. */
  counts: "nights",
  /** A language tag. Without one, the language of the page. */
  locale: "",
  /** The first day of the week, 0 for Sunday. Without one, the language's own. */
  first: -1,
  min: "",
  max: "",
  off: "",
  night: "{n} night",
  nights: "{n} nights",
  day: "{n} day",
  days: "{n} days",
  askFirst: "Choose the first day",
  askLast: "Now the other end",
  wrongShape: "Write the day as {shape}",
  closed: "{day} is closed",
  /** A stretch that a closed day stops, and one that begins again because no night fits before it. */
  stops: "{day} is closed: ends {end}",
  restarts: "{day} is closed: starts again {from}",
  /** Past the latest day, and before the earliest. */
  until: "Open until {day}",
  since: "Open from {day}",
  before: "The last day is before the first",
  /** Between the two days, for a screen reader. */
  to: "to",
};

/** What it tells the page, on its root: `pull` with every day the hand gains or loses, `change` once the days are chosen. */
export const events = { change: "xpui-date-range-picker-change", pull: "xpui-date-range-picker-pull" } as const;

/** A finger that rests this long on a day takes hold of it. Before that the page scrolls under it. */
const HOLD_MS = 220;
/** A finger that goes this far sideways pulls at once: the page only scrolls up and down. */
const SIDEWAYS = 8;
/** Beside the days a hand holds on to the last one, and after this long the month turns under it. In weeks, and in milliseconds. */
const BESIDE = 0.4;
const TURN_MS = 480;
const AGAIN_MS = 820;
/** About how wide a day is, in pixels: so finely a movement between two of them ends. */
const CELL = 54;

interface Cell {
  readonly day: number;
  readonly wrap: HTMLElement;
  readonly button: HTMLButtonElement;
}
interface Sheet {
  readonly element: HTMLElement;
  readonly over: HTMLElement;
  readonly wall: HTMLElement;
  readonly y: number;
  readonly m: number;
  readonly first: number;
  readonly cells: readonly Cell[];
}
interface Days {
  readonly a?: number;
  readonly b?: number;
}
/** A hand on the calendar, from going down to coming up. */
interface Hand {
  readonly id: number;
  readonly day: number;
  readonly x: number;
  readonly y: number;
  point: PointerEvent;
  /** The end that stays where it is. Nothing yet: a finger that may be about to scroll. */
  anchor?: number;
  live: number;
  slack: number;
  readonly share: number;
  hasMoved: boolean;
  /** Which way the month is about to turn, and whether it has turned: then the last day stays until the hand is back on the days. */
  way: number;
}

export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView!;
  const find = <Part extends HTMLElement>(name: string): Part => root.querySelector<Part>(`.xpui-date-range-picker__${name}`)!;
  const make = (name: string, attributes: Record<string, string> = {}, tag = "div"): HTMLElement => {
    const made = page.createElement(tag);
    made.className = `xpui-date-range-picker__${name}`;
    for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value);
    return made;
  };
  const texts = Array.from(root.querySelectorAll<HTMLInputElement>(".xpui-form-field__control"));
  const stage = find("stage");
  const week = find("week");
  const [count, counted] = [find("count"), find("counted")];
  const line = find("line");
  const said = find("said");
  const steps = Array.from(root.querySelectorAll<HTMLButtonElement>(".xpui-date-range-picker__step"));
  const inDays = options.counts === "days";
  count.toggleAttribute("data-xpui-days", inDays);

  // ---- the language and the rules
  const locale = knownLocale(options.locale || root.closest("[lang]")?.getAttribute("lang") || view.navigator.language || "en");
  const layout = layoutOf(locale);
  const weekStart = options.first >= 0 && options.first <= 6 ? options.first : weekStartOf(locale);
  const numberOf = (iso: string): number | undefined => {
    const day = fromIso(iso);
    return day && dayNumber(day);
  };
  const earliest = numberOf(options.min) ?? -Infinity;
  const latest = numberOf(options.max) ?? Infinity;
  const off = new Set(options.off.split(/\s+/).map((word) => numberOf(word)));
  const offWeekends = options.off.split(/\s+/).includes("weekends");
  let extra: ((day: Ymd) => boolean) | undefined;
  const isOpen = (n: number): boolean => {
    if (n < earliest || n > latest || off.has(n)) return false;
    const day = fromDayNumber(n);
    return !(offWeekends && [0, 6].includes(weekdayOf(day))) && !extra?.(day);
  };
  /** How far a stretch from one day reaches towards another. Only named days and the bounds closed: the nearest one is found at once, also for a year far away. */
  const reachOf = (from: number, to: number): Reach => {
    if (offWeekends || extra) return reach(from, to, isOpen);
    const step = Math.sign(to - from);
    // a bound already passed stops it at the first step, as the walk does
    const bound = step > 0 ? Math.max(latest + 1, from + 1) : Math.min(earliest - 1, from - 1);
    const walls = [...off, bound].filter((n): n is number => n !== undefined && Number.isFinite(n) && (n - from) * step > 0 && (to - n) * step >= 0);
    if (walls.length === 0) return { end: to };
    const wall = step > 0 ? Math.min(...walls) : Math.max(...walls);
    return { end: wall - step, wall };
  };
  const words = (n: number, shape: Intl.DateTimeFormatOptions): string => wordsOf(fromDayNumber(n), locale, shape);
  const whole: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
  const whyOf = (wall: number, month: "long" | "short" = "long"): string => {
    const shape = { day: "numeric", month } as const;
    if (wall > latest) return options.until.replace("{day}", words(latest, shape));
    if (wall < earliest) return options.since.replace("{day}", words(earliest, shape));
    return options.closed.replace("{day}", words(wall, shape));
  };
  const sayDay = (n: number, month: "long" | "short" = "long"): string => words(n, { day: "numeric", month });
  const isBound = (n: number): boolean => n > latest || n < earliest;
  const now = new Date();
  const today = dayNumber({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });

  // ---- what is chosen, and what is on its way
  /** What the page wrote, as `defaultValue` has it: a mount after another one, or a field that was typed in, doesn't change it. */
  const started = texts.map((text) => text.getAttribute("value") ?? "");
  /** Typed before the script ran: read as typing once the calendar stands. */
  const typedEarly = texts.map((text) => text.value);
  const early = typedEarly.some((text, i) => text !== started[i]);
  let chosen: Days = {};
  /** With two presses, or by key: the end that stays, while the other one is still to be chosen. */
  let anchor: number | undefined;
  /** Where a pointer or the focus is meanwhile. */
  let live: number | undefined;
  /** What Escape goes back to. */
  let before: Days | undefined;
  /** The closed day that stops it. */
  let wall: number | undefined;
  /** What the line says when a press began the stay again over a closed day: nothing of it is drawn, so there is no wall to say it. */
  let note: { readonly closed: number; readonly from: number } | undefined;
  let hand: Hand | undefined;
  /** The day that was pressed, for the click that follows. A held pointer is the calendar's, and its click doesn't say the day. */
  let pressed: number | undefined;
  let focusDay = today;
  let turning: ReturnType<typeof setTimeout> | undefined;
  let holding: ReturnType<typeof setTimeout> | undefined;

  /** What is seen: the two days, and whether the second is there. */
  function seen(): { a?: number; b?: number } {
    const still = hand?.anchor ?? anchor;
    if (still === undefined) return chosen;
    const other = hand?.anchor !== undefined ? hand.live : (live ?? (before?.b !== undefined ? (before.a === still ? before.b : before.a) : still));
    if (other === undefined || (other === still && !inDays)) return { a: still };
    return { a: Math.min(still, other), b: Math.max(still, other) };
  }
  const amountOf = ({ a, b }: Days): number => (a === undefined || b === undefined ? 0 : b - a + (inDays ? 1 : 0));
  const sentence = (n: number): string => (inDays ? (n === 1 ? options.day : options.days) : n === 1 ? options.night : options.nights).replace("{n}", numberIn(n, locale));

  // ---- the fields. The day goes with the form in a field of its own, so nobody has to read a language
  // Keep the editable value and submitted ISO date intact. At rest, show a short local date.
  const summaries = texts.map((text) => {
    const summary = make("summary", { "aria-hidden": "true" }, "span");
    text.after(summary);
    return summary;
  });
  const isos = texts.map((text) => {
    const iso = make("iso", { type: "hidden", name: text.name }, "input") as HTMLInputElement;
    text.after(iso);
    text.removeAttribute("name");
    text.placeholder = layout.shape;
    return iso;
  });
  /** A typed day that was refused: its field keeps what was typed, with its complaint, until it is typed again or a day is chosen. */
  const wrongNow = ["", ""];
  /**
   * The form gets what is chosen. A hand that pulls is written along in the fields as well, since letting go chooses it; an end that
   * is only looked at, by key or a resting pointer, shows in the drawing and the count alone.
   */
  function writeFields(skip = -1): void {
    const preview = seen();
    const { a, b } = hand?.anchor !== undefined ? preview : chosen;
    const { a: sendA, b: sendB } = chosen;
    [a, b].forEach((day, i) => {
      // A hover or key press previews the other end without submitting it.
      const shown = i === 0 ? preview.a : preview.b;
      const summary = summaries[i]!;
      const short = shown === undefined || wrongNow[i] ? "" : words(shown, { month: "short", day: "numeric" });
      if (summary.textContent !== short) summary.textContent = short;
      summary.toggleAttribute("data-xpui-preview", shown !== day);
      const sent = [sendA, sendB][i];
      const iso = sent === undefined ? "" : toIso(fromDayNumber(sent));
      if (isos[i]!.value !== iso && !wrongNow[i]) isos[i]!.value = iso;
      const text = day === undefined ? "" : formatDay(fromDayNumber(day), locale);
      if (i !== skip && texts[i]!.value !== text && !wrongNow[i]) texts[i]!.value = text;
    });
  }
  /** The fields' own complaints: each takes its back on its own input, so one that the other field put right is told here. */
  let fields: ReturnType<typeof mountFields> = [];
  function calmFields(): void {
    texts.forEach((text, i) => {
      wrongNow[i] = "";
      text.setCustomValidity("");
      if (text.hasAttribute("aria-invalid")) fields[i]?.setWrong();
    });
  }

  /**
   * Why the stretch is where it is, in the words that say most first and the ones that fit a narrow line after: the closed day that
   * stops it and where it ends, or the one that made it begin again; with the month in short; then the closed day alone.
   */
  function whyNow(): readonly string[] {
    if (note === undefined && wall === undefined) return [];
    const { a, b } = seen();
    const said = (month: "long" | "short"): string[] => {
      if (note) return [options.restarts.replace("{day}", sayDay(note.closed, month)).replace("{from}", sayDay(note.from, month))];
      if (wall === undefined || isBound(wall) || a === undefined || b === undefined || b <= a) return [];
      return [options.stops.replace("{day}", sayDay(wall, month)).replace("{end}", sayDay(wall > b ? b : a, month))];
    };
    const alone = (month: "long" | "short"): string => whyOf(note ? note.closed : wall!, month);
    return [...said("long"), ...said("short"), alone("long"), alone("short")];
  }

  // ---- the line over the days: the month, or why something can't be. The new words come in behind one straight edge
  const [lineA, lineB] = line.children as unknown as [HTMLElement, HTMLElement];
  let front = lineA;
  let says = "";
  /** Out of sight, as wide as the line and set like it: what is measured, so that the line itself is never changed by it. */
  const probe = make("probe", { "aria-hidden": "true" }, "span");
  line.append(probe);
  const fits = (words: string): boolean => {
    probe.textContent = words;
    return probe.offsetHeight <= line.parentElement!.offsetHeight;
  };
  /** Once a turn has ended, the words that were turned away are gone: nothing is left that could be taller than the bar. */
  const clearBack = (): void => void (front === lineA ? lineB : lineA).replaceChildren();
  const lineSprings = createSprings({ root, motion, signal }, { cut: 1 }, ({ cut }) => {
    line.style.setProperty("--xpui-date-range-picker-cut", cut.toFixed(4));
    if (cut >= 1) clearBack();
  });
  /** `still`: the words are put in their place at once, with no turn: the width has changed, and the longer ones may not fit it. */
  function writeLine(way = 1, still = false): void {
    const wrong = texts.find((text) => text.getAttribute("aria-invalid") === "true");
    const choices = wrong ? [root.querySelectorAll(".xpui-form-field__says")[texts.indexOf(wrong)]!.textContent] : whyNow();
    const month = wordsOf({ y: sheet.y, m: sheet.m, d: 1 }, locale, { month: "long", year: "numeric" });
    // the line is as high as its bar: the first words that fit in it are the ones said, so it never covers the days
    const next = (choices.find((words) => words !== "" && fits(words)) ?? choices.at(-1)) || month;
    probe.textContent = "";
    if (next === says) return;
    const isFirst = says === "";
    says = next;
    front = front === lineA ? lineB : lineA;
    front.textContent = next;
    front.toggleAttribute("data-xpui-wrong", wrong !== undefined);
    line.toggleAttribute("data-xpui-turned", front === lineB);
    line.style.setProperty("--xpui-date-range-picker-way", String(way));
    if (still) return void lineSprings.set({ cut: 1 });
    lineSprings.set({ cut: isFirst ? 1 : 0 });
    lineSprings.to({ cut: 1 }, springs.track, { cut: 260 });
  }

  // ---- the months: always six weeks, so none is taller than another
  let sheet: Sheet;
  let old: Sheet | undefined;
  const turn = createSprings({ root, motion, signal }, { turn: 1 }, ({ turn: at }) => {
    stage.style.setProperty("--xpui-date-range-picker-turn", at.toFixed(5));
    if (at >= 1) tidy();
  });
  /** The month that has gone is taken away, but not under a finger: it would take the finger's movements with it. */
  function tidy(): void {
    stage.removeAttribute("data-xpui-moving");
    if (hand) return;
    for (const one of Array.from(stage.children)) if (one !== sheet.element) one.remove();
    old = undefined;
  }

  function build(y: number, m: number): Sheet {
    const element = make("sheet", { role: "grid", "aria-multiselectable": "true", "aria-label": wordsOf({ y, m, d: 1 }, locale, { month: "long", year: "numeric" }) });
    const days = sheetOf(y, m, weekStart);
    const over = make("over", { "aria-hidden": "true" });
    const cells: Cell[] = [];
    for (let r = 0; r < ROWS; r++) {
      const row = make("row", { role: "row" });
      for (const day of days.slice(r * 7, r * 7 + 7)) {
        const n = dayNumber(day);
        const wrap = make("day", { role: "gridcell", ...(n === today && { "aria-current": "date" }), ...(day.m !== m && { "data-xpui-beside": "" }) });
        const button = make("figure", { type: "button", tabindex: "-1", "data-xpui-day": toIso(day) }, "button") as HTMLButtonElement;
        const copy = make("figure", n === today ? { "data-xpui-today": "" } : {}, "span");
        button.textContent = copy.textContent = numberIn(day.d, locale);
        wrap.append(button);
        row.append(wrap);
        over.append(copy);
        cells.push({ day: n, wrap, button });
      }
      element.append(row);
    }
    const wallMark = make("wall", { "aria-hidden": "true" });
    element.append(over, wallMark);
    return { element, over, wall: wallMark, y, m, first: cells[0]!.day, cells };
  }

  function show(y: number, m: number): void {
    if (sheet && sheet.y === y && sheet.m === m) return;
    const way = sheet ? Math.sign((y - sheet.y) * 12 + m - sheet.m) : 0;
    if (old) old.element.setAttribute("data-xpui-gone", "");
    old = sheet;
    sheet = build(y, m);
    stage.append(sheet.element);
    if (old) {
      old.element.setAttribute("data-xpui-leaving", "");
      old.element.setAttribute("inert", "");
      stage.setAttribute("data-xpui-moving", "");
      stage.style.setProperty("--xpui-date-range-picker-way", String(way));
      turn.set({ turn: 0 });
    }
    paint();
    draw();
    writeLine(way || 1);
    turn.to({ turn: 1 }, springs.sheet, { turn: 376 });
  }
  const monthOf = (n: number): Ymd => fromDayNumber(n);
  /** Turns only if the day is not to be seen: one of the next month at the end of the sheet is. */
  const goTo = (n: number, always = false): void => {
    if (!always && n >= sheet.first && n < sheet.first + 7 * ROWS) return;
    const { y, m } = monthOf(n);
    show(y, m);
  };
  function turnMonth(way: number): void {
    const { y, m } = addMonths({ y: sheet.y, m: sheet.m, d: 1 }, way);
    show(y, m);
  }
  const canTurn = (way: number): boolean => {
    const to = addMonths({ y: sheet.y, m: sheet.m, d: 1 }, way);
    return way < 0 ? dayNumber(addDays(addMonths(to, 1), -1)) >= earliest : dayNumber(to) <= latest;
  };

  /** Who can be pressed, and what is said of each day. */
  function paint(): void {
    const { a, b } = seen();
    const names = root.querySelectorAll(".xpui-form-field__label");
    for (const { day, wrap, button } of sheet.cells) {
      const isEnd = day === a || day === b;
      wrap.setAttribute("aria-selected", String(a !== undefined && day >= a && day <= (b ?? a)));
      wrap.toggleAttribute("data-xpui-end", isEnd);
      const own = !isEnd ? "" : `, ${names[day === a ? 0 : 1]!.textContent}`;
      button.setAttribute("aria-label", words(day, whole) + own);
      const open = isOpen(day);
      if (open) button.removeAttribute("aria-disabled");
      else button.setAttribute("aria-disabled", "true");
      wrap.toggleAttribute("data-xpui-closed", !open);
      button.tabIndex = day === focusDay ? 0 : -1;
    }
    Array.from(sheet.over.children, (copy, i) => {
      const { day, wrap } = sheet.cells[i]!;
      copy.toggleAttribute("data-xpui-month", wrap.hasAttribute("data-xpui-beside"));
      copy.toggleAttribute("data-xpui-end", day === a || day === b);
      copy.toggleAttribute("data-xpui-departure", day === b && day !== a);
    });
    for (const step of steps) {
      if (canTurn(Number(step.getAttribute("data-xpui-way")))) step.removeAttribute("aria-disabled");
      else step.setAttribute("aria-disabled", "true");
    }
  }

  // ---- the stretch: weekly bands, drawn from where it begins and where it ends. `was` is an older one that shuts
  const shape = createSprings({ root, motion, signal }, { from: 0, to: 0, wasFrom: 0, wasTo: 0, open: 0, wall: 0, loose: 1 }, () => draw());
  let size: DOMRect | undefined;
  /** How round the corners are: an element that nobody sees is as wide as that, so the page's setting is heard and never asked for. */
  const corner = make("corner", { "aria-hidden": "true" });
  let radius = 0;
  /** Which end is under the hand: that edge stays straight until it is let go. */
  let held: "from" | "to" | undefined;
  const isMirrored = (): boolean => view.getComputedStyle(root).direction === "rtl";
  let mirrored = false;

  function draw(): void {
    const { from, to, wasFrom, wasTo, open, wall: stands, loose } = shape.now;
    count.style.setProperty("--xpui-date-range-picker-open", open.toFixed(4));
    count.toggleAttribute("data-xpui-shut", open < 0.004);
    const { left = 0, top = 0, width = 0, height = 0 } = size ?? {};
    const fine = view.devicePixelRatio || 1;
    // on a pixel of the screen, or the edge would be soft
    const snap = (at: number, start: number): number => Math.round((start + at) * fine) / fine - start;
    // Leave space between weeks. End the tint directly behind the two markers.
    const cell = width / 7;
    const row = height / ROWS;
    const diameter = Math.max(0, Math.min(cell, row) - 6);
    const band = (piece: Corner[]): string => {
      const first = piece[0]!;
      const last = piece[1]!;
      const inset = Math.min((cell - diameter) / 2, (last.across - first.across) * cell / 2);
      const place = ({ across, down }: Corner): readonly [number, number] => {
        const x = across * cell + (across === first.across ? inset : -inset);
        const y = down * row + (down === first.down ? 3 : -3);
        return [snap(mirrored ? width - x : x, left), snap(y, top)];
      };
      return pathOf(piece, place, radius, radius * loose);
    };
    for (const one of old ? [sheet, old] : [sheet]) {
      const was = outlineOf(wasFrom - one.first, wasTo - one.first).map(band);
      const is = outlineOf(from - one.first, to - one.first, held).map(band);
      one.over.style.clipPath = `path("${[...was, ...is].join("") || "M0 0"}")`;
      one.wall.style.setProperty("--xpui-date-range-picker-stands", stands.toFixed(4));
    }
  }
  /** The hand has an edge, or lets go of it: then its corners come back. */
  function hold(edge: "from" | "to" | undefined): void {
    if (edge) held = edge;
    shape.to({ loose: edge ? 0 : 1 }, edge ? springs.touch : springs.track, { loose: 12 });
  }

  /** Sends the stretch to what is seen. If it has nothing in common with the one that is there, that one shuts and the new one opens. */
  function move(): void {
    const { a, b } = seen();
    hold(undefined);
    shape.to({ open: amountOf({ ...(a !== undefined && { a }), ...(b !== undefined && { b }) }) > 0 ? 1 : 0, wall: wall === undefined ? 0 : 1 }, springs.track, { open: 60, wall: 36 });
    const at = shape.now;
    const isThere = at.to > at.from;
    const px = { from: CELL, to: CELL, wasFrom: CELL, wasTo: CELL };
    if (a === undefined) return void shape.to({ to: at.from }, springs.track, px);
    const [from, to] = [a, (b ?? a) + 1];
    if (isThere && (Math.abs(aim.from - from) < 0.01 || Math.abs(aim.to - to) < 0.01)) {
      aim = { from, to };
      return void shape.to({ from, to }, springs.track, px);
    }
    aim = { from, to };
    if (isThere) {
      shape.set({ wasFrom: at.from, wasTo: at.to, from, to: from });
      shape.to({ wasTo: at.wasFrom }, springs.touch, px);
    } else shape.set({ from, to: from });
    shape.to({ from, to }, springs.touch, px);
  }
  let aim = { from: 0, to: 0 };

  function standWall(): void {
    if (wall === undefined) return;
    const index = wall - sheet.first;
    const still = hand?.anchor ?? anchor ?? chosen.a ?? wall;
    const { a, b } = seen();
    const ahead = wall > (b ?? a ?? still);
    const onSheet = index >= 0 && index < 7 * ROWS;
    const x = (index % 7) + (ahead ? 0 : 1);
    // at the end of a row the stretch goes on in the next one: there is nothing for the bar to stand against, and alone it is a stray mark
    sheet.wall.toggleAttribute("hidden", !onSheet || x % 7 === 0);
    sheet.wall.style.setProperty("--xpui-date-range-picker-x", String(x));
    sheet.wall.style.setProperty("--xpui-date-range-picker-y", String(Math.floor(index / 7)));
    sheet.wall.style.setProperty("--xpui-date-range-picker-side", ahead ? "0" : "-1");
  }

  let written = "";
  /** Everything that says what is seen, in one go with the picture: number, fields, line. */
  function write(skip = -1): void {
    const days = seen();
    const key = `${days.a} ${days.b} ${wall} ${skip}`;
    const n = amountOf(days);
    if (n > 0) {
      const [first = "", last = ""] = sentence(n).split(numberIn(n, locale));
      const figure = make("number", {}, "span");
      figure.textContent = numberIn(n, locale);
      if (counted.textContent !== sentence(n)) counted.replaceChildren(...[first && word(first), figure, last && word(last)].filter((part) => part !== ""));
    }
    writeFields(skip);
    standWall();
    writeLine();
    if (key === written) return;
    written = key;
    paint();
  }
  // its room is there from the start, for three figures and the longer word: the dates beside it never move
  const room = make("room", {}, "span");
  room.textContent = sentence(888);
  count.append(room);
  const word = (text: string): HTMLElement => Object.assign(make("word", {}, "span"), { textContent: text.trim() });

  const detail = ({ a, b }: Days = chosen): { start: string; end: string; nights: number; days: number } => {
    const iso = (n?: number): string => (n === undefined ? "" : toIso(fromDayNumber(n)));
    const between = a !== undefined && b !== undefined ? b - a : 0;
    return { start: iso(a), end: iso(b), nights: between, days: b === undefined ? 0 : between + 1 };
  };
  const tell = (name: string): void => void root.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail(name === events.pull ? seen() : chosen) }));
  function announce(): void {
    const days = seen();
    const n = amountOf(days);
    const why = whyNow()[0] ?? "";
    said.textContent = days.a === undefined ? options.askFirst : n > 0 ? `${sentence(n)}, ${words(days.a, whole)} ${options.to} ${words(days.b!, whole)}${why && `. ${why}`}` : `${words(days.a, whole)}. ${why || options.askLast}`;
  }

  // ---- choosing: by pulling, with two presses, or by key
  const isOff = (): boolean => texts.some((text) => text.matches(":disabled"));
  /** Two ends, whichever was first. One that has no night begins a stretch, and waits for the other end. */
  function choose(from: number, to: number): void {
    const isWhole = from !== to || inDays;
    chosen = isWhole ? { a: Math.min(from, to), b: Math.max(from, to) } : { a: from };
    anchor = isWhole ? undefined : from;
    live = before = undefined;
    focusDay = to;
    calmFields();
    settle();
    announce();
    tell(events.change);
  }
  function settle(skip = -1): void {
    write(skip);
    paint();
    move();
  }
  /** Takes hold of an end that is chosen already: the other one stays. */
  function otherEnd(day: number): number | undefined {
    if (anchor !== undefined || chosen.b === undefined) return undefined;
    return day === chosen.a ? chosen.b : day === chosen.b ? chosen.a : undefined;
  }
  function press(day: number): void {
    if (isOff()) return;
    focusDay = day;
    note = undefined;
    if (anchor !== undefined) {
      const { end, wall: stop } = reachOf(anchor, day);
      wall = stop;
      if (end !== anchor || (inDays && stop === undefined)) return choose(anchor, end);
      if (day === anchor || !isOpen(day)) return settle();
      // no night fits before the closed day: the press begins the stay again, and the line says why
      if (stop !== undefined && !isBound(stop)) note = { closed: stop, from: day };
    }
    if (!isOpen(day)) return;
    wall = undefined;
    const other = otherEnd(day);
    if (other !== undefined) {
      [anchor, before, live] = [other, chosen, day];
      return settle();
    }
    begin(day);
  }
  /** The first of two. */
  function begin(day: number): void {
    [anchor, live, before] = [day, undefined, undefined];
    chosen = { a: day };
    calmFields();
    settle();
    announce();
    tell(events.change);
  }
  function back(): boolean {
    if (hand?.anchor !== undefined) {
      drop();
      pressed = NaN; // letting go after it is no press either
    } else if (before) {
      [chosen, anchor, live, before] = [before, undefined, undefined, undefined];
    } else return false;
    wall = undefined;
    note = undefined;
    settle();
    return true;
  }

  // ---- the hand
  function underHand(point: PointerEvent): { day: number; share: number; beside: number } {
    const { x, y, width, height } = pointIn(stage, point);
    const down = (y / height) * ROWS;
    const { index, share } = placeAt(((mirrored ? width - x : x) / width) * 7, down);
    return { day: sheet.first + index, share, beside: down < -BESIDE ? -1 : down > ROWS + BESIDE ? 1 : 0 };
  }
  function take(): void {
    if (!hand || hand.anchor !== undefined) return;
    clearTimeout(holding);
    stage.setPointerCapture(hand.id);
    hand.anchor = anchor ?? otherEnd(hand.day) ?? hand.day;
    hand.live = hand.day;
    if (anchor !== undefined) hand.live = reachOf(anchor, hand.day).end;
    wall = undefined;
    note = undefined;
    // the edge of an end stands at the far side of its day, and the hand somewhere in it: it comes to the hand on the way
    hand.slack = hand.anchor === hand.day ? 0 : hand.day > hand.anchor ? 1 - hand.share : hand.share;
    root.setAttribute("data-xpui-held", "");
    settle();
  }
  /** The edge goes where the hand is, and the number with it: both in one go. */
  function follow(point: PointerEvent): void {
    if (hand?.anchor === undefined) return;
    hand.point = point;
    const { day, share, beside } = underHand(point);
    if (beside !== 0 || hand.way !== 0) {
      if (beside === hand.way) return;
      clearTimeout(turning);
      hand.way = beside;
      lightStep(beside);
      if (beside !== 0) return void (turning = setTimeout(turnUnder, TURN_MS));
    }
    if (day !== hand.day) hand.hasMoved = true;
    if (!hand.hasMoved) return;
    pullTo(hand.anchor, day, share);
  }
  function pullTo(still: number, day: number, share: number): void {
    const { end, wall: stop } = reachOf(still, day);
    const was = amountOf(seen());
    const left = hand!.slack * Math.max(0, 1 - Math.abs(day + share - (hand!.day + hand!.share)));
    const at = end === day ? pulled(still, end, share, left) : pulled(still, end, end > still ? 1 : 0);
    hand!.live = end;
    if (stop !== wall) {
      wall = stop;
      shape.to({ wall: wall === undefined ? 0 : 1 }, springs.touch, { wall: 36 });
    }
    aim = at;
    shape.set(at);
    hold(end > still ? "to" : end < still ? "from" : undefined);
    write();
    const n = amountOf(seen());
    if (n === was) return;
    shape.to({ open: n > 0 ? 1 : 0 }, springs.track, { open: 60 });
    tell(events.pull);
  }
  function lightStep(way: number): void {
    for (const step of steps) step.toggleAttribute("data-xpui-near", way !== 0 && Number(step.getAttribute("data-xpui-way")) === way);
  }
  /** The hand waits beside the days: the next month comes to it, and the stretch goes on there. */
  function turnUnder(): void {
    if (!hand || hand.way === 0 || !canTurn(hand.way)) return;
    hand.hasMoved = true;
    turnMonth(hand.way);
    write();
    turning = setTimeout(turnUnder, AGAIN_MS);
  }
  function drop(): void {
    clearTimeout(holding);
    clearTimeout(turning);
    const { id } = hand ?? {};
    hand = undefined;
    root.removeAttribute("data-xpui-held");
    lightStep(0);
    if (id !== undefined && stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
    if (!stage.hasAttribute("data-xpui-moving")) tidy();
  }

  stage.addEventListener("pointerdown", (event) => {
    if (hand || event.button !== 0 || !event.isPrimary || event.ctrlKey || isOff()) return;
    pressed = undefined;
    measure();
    const { day, share } = underHand(event);
    if (!isOpen(day) && anchor === undefined) return;
    hand = { id: event.pointerId, day, share, x: event.clientX, y: event.clientY, point: event, live: day, slack: 0, hasMoved: false, way: 0 };
    if (event.pointerType === "touch") holding = setTimeout(take, HOLD_MS);
    else take();
  }, { signal });
  stage.addEventListener("pointermove", (event) => {
    if (hand?.id === event.pointerId) {
      if (hand.anchor === undefined) {
        const [x, y] = [Math.abs(event.clientX - hand.x), Math.abs(event.clientY - hand.y)];
        if (x < SIDEWAYS || x < y) return;
        take();
      }
      return follow(event);
    }
    if (event.pointerType === "touch" || anchor === undefined || hand) return;
    // Hover selects a whole date. Only an active drag follows fractional positions.
    const { day, beside } = underHand(event);
    if (beside === 0) point(day);
  }, { signal });
  /** The other end, while it is only pointed at. */
  function point(day: number): void {
    if (anchor === undefined) return;
    const { end, wall: stop } = reachOf(anchor, day);
    if (end === live && stop === wall) return;
    [live, wall] = [end, stop];
    if (end !== anchor) note = undefined; // pointing at a day that reaches somewhere ends it: the pressed day itself does not
    aim = pulled(anchor, end, end > anchor ? 1 : 0);
    shape.to(aim, springs.track, { from: CELL, to: CELL });
    hold(undefined);
    write();
    shape.to({ open: amountOf(seen()) > 0 ? 1 : 0, wall: wall === undefined ? 0 : 1 }, springs.track, { open: 60, wall: 36 });
  }
  stage.addEventListener("pointerleave", () => {
    if (hand || anchor === undefined || live === undefined) return;
    [live, wall] = [undefined, undefined];
    settle();
  }, { signal });
  stage.addEventListener("pointerup", (event) => {
    if (hand?.id !== event.pointerId) return;
    const { anchor: still, live: end, hasMoved, day } = hand;
    if (still === undefined || !hasMoved) {
      pressed = day; // a press: what happens comes with the click, if one comes (a phone sends none after a long press)
      drop();
      if (still !== undefined) settle();
      return;
    }
    pressed = NaN; // the click after a pull is no press
    const stop = wall;
    drop();
    wall = stop;
    choose(still, end);
  }, { signal });
  for (const name of ["pointercancel", "lostpointercapture"] as const) {
    stage.addEventListener(name, (event) => {
      // a finger's day holds it of itself, and lets go when the calendar takes it: that is no loss
      if (hand?.id !== event.pointerId || (name === "lostpointercapture" && event.target !== stage)) return;
      const wasPulling = hand.anchor !== undefined;
      drop();
      wall = undefined;
      if (wasPulling) settle();
    }, { signal });
  }
  // once a finger has hold of a day the page may not scroll away under it. Heard on what was touched: that may leave the page meanwhile
  const touched = new WeakSet<EventTarget>();
  stage.addEventListener("touchstart", ({ target }) => {
    if (!target || touched.has(target)) return;
    touched.add(target);
    target.addEventListener("touchmove", (event) => void (hand?.anchor !== undefined && event.cancelable && event.preventDefault()), { signal, passive: false });
  }, { signal, passive: true });
  stage.addEventListener("contextmenu", (event) => void (hand && event.preventDefault()), { signal });
  stage.addEventListener("click", (event) => {
    const figure = (event.target as Element).closest<HTMLElement>(".xpui-date-range-picker__figure");
    const day = event.detail === 0 ? numberOf(figure?.getAttribute("data-xpui-day") ?? "") : (pressed ?? numberOf(figure?.getAttribute("data-xpui-day") ?? ""));
    pressed = undefined;
    if (day !== undefined && !Number.isNaN(day)) press(day);
  }, { signal });

  /** Gone on from where a closed day stopped the stretch: the line says the month again. */
  function goneOn(): void {
    note = undefined;
    if (anchor !== undefined || wall === undefined) return;
    [wall, written] = [undefined, ""];
    shape.to({ wall: 0 }, springs.track, { wall: 36 });
  }

  // ---- the keys
  const shifted = (n: number, key: string): number | undefined => {
    const day = fromDayNumber(n);
    const row = (weekdayOf(day) - weekStart + 7) % 7;
    const way = mirrored ? -1 : 1;
    const by: Readonly<Record<string, number>> = { ArrowLeft: -way, ArrowRight: way, ArrowUp: -7, ArrowDown: 7, Home: -row, End: 6 - row };
    if (key in by) return n + by[key]!;
    return key === "PageUp" ? dayNumber(addMonths(day, -1)) : key === "PageDown" ? dayNumber(addMonths(day, 1)) : undefined;
  };
  function focusOn(day: number): void {
    focusDay = day;
    goTo(day);
    for (const cell of sheet.cells) cell.button.tabIndex = cell.day === day ? 0 : -1;
    sheet.cells[day - sheet.first]?.button.focus({ preventScroll: true });
  }
  stage.addEventListener("keydown", (event) => {
    const day = numberOf((event.target as Element).getAttribute("data-xpui-day") ?? "");
    if (day === undefined || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || isOff()) return;
    mirrored = isMirrored();
    const to = shifted(day, event.key);
    if (to === undefined) return;
    event.preventDefault();
    if (!event.shiftKey) {
      // gone on from where a closed day stopped it: the line says the month again
      goneOn();
      focusOn(to);
      return point(to);
    }
    const still = anchor ?? otherEnd(day) ?? day;
    if (!isOpen(still)) return focusOn(to);
    const { end, wall: stop } = reachOf(still, to);
    wall = stop;
    choose(still, end);
    focusOn(end);
    if (end === still) anchor = still;
  }, { signal });
  // the keys are heard here as well, so a pull can be given up while nothing in it has the focus
  page.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || !(hand || root.contains(page.activeElement))) return;
    if (back()) event.preventDefault();
  }, { signal, capture: true });
  root.addEventListener("focusout", ({ relatedTarget }) => {
    if (!hand && before && !(relatedTarget && root.contains(relatedTarget as Node))) back();
  }, { signal });

  for (const step of steps) {
    step.addEventListener("click", () => {
      const way = Number(step.getAttribute("data-xpui-way"));
      if (!canTurn(way)) return;
      goneOn();
      turnMonth(way);
      const { y, m } = addMonths(fromDayNumber(focusDay), way);
      focusDay = dayNumber({ y: sheet.y, m: sheet.m, d: y === sheet.y && m === sheet.m ? addMonths(fromDayNumber(focusDay), way).d : 1 });
      write();
      paint();
    }, { signal });
  }

  // ---- typing. Two days in one go are taken apart
  const wrongWords = (i: number, sentence: string): void => {
    wrongNow[i] = sentence;
    texts[i]!.setCustomValidity(sentence);
    if (sentence) texts[i]!.setAttribute("data-xpui-wrong", sentence);
  };
  function typed(i: number, isDone: boolean): void {
    const both = twoIn(texts[i]!.value);
    if (both) [texts[0]!.value, texts[1]!.value] = both;
    anchor = live = before = wall = undefined;
    note = undefined;
    const read = texts.map((text, at) => {
      if (text.value.trim() === "") return void wrongWords(at, "");
      const day = parseTyped(text.value, layout, isDone || at !== i);
      const n = day && dayNumber(day);
      wrongWords(at, n === undefined ? options.wrongShape.replace("{shape}", layout.shape) : isOpen(n) ? "" : whyOf(n));
      return n !== undefined && isOpen(n) ? n : undefined;
    });
    let [a, b] = read;
    if (a !== undefined && b !== undefined) {
      const isBefore = inDays ? b < a : b <= a;
      const { wall: stop } = isBefore ? { wall: undefined } : reachOf(a, b);
      wrongWords(1, isBefore ? options.before : stop === undefined ? "" : whyOf(stop));
      if (isBefore || stop !== undefined) b = undefined;
    }
    chosen = { ...(a !== undefined && { a }), ...(b !== undefined && { b }) };
    const shown = i === 1 ? (read[1] ?? read[0]) : (read[0] ?? read[1]);
    if (shown !== undefined) {
      focusDay = shown;
      goTo(shown);
    }
    const lone = a === undefined && read[1] !== undefined;
    isos.forEach((iso, at) => (iso.value = read[at] !== undefined && (at === 0 || b !== undefined || lone) ? toIso(fromDayNumber(read[at]!)) : ""));
    if (isDone || both) texts.forEach((text, at) => read[at] !== undefined && (text.value = formatDay(fromDayNumber(read[at]!), locale)));
    if (a !== undefined && read[1] === undefined && texts[1]!.value.trim() === "") anchor = a;
    texts.forEach((text, at) => void (wrongNow[at] === "" && text.hasAttribute("aria-invalid") && fields[at]?.setWrong()));
    draft();
    tell(events.change);
  }
  /** As `write`, but the fields stay as they were typed. */
  function draft(): void {
    const kept = [texts.map((text) => text.value), isos.map((iso) => iso.value)] as const;
    write();
    texts.forEach((text, i) => void (text.value !== kept[0][i] && (text.value = kept[0][i]!)));
    isos.forEach((iso, i) => (iso.value = kept[1][i]!));
    paint();
    move();
  }
  fields = mountFields(root, signal);
  mountButtons(root, signal);
  texts.forEach((text, i) => {
    text.addEventListener("input", () => typed(i, false), { signal });
    text.addEventListener("change", () => typed(i, true), { signal });
    text.addEventListener("invalid", () => writeLine(), { signal });
  });

  // ---- from the page
  function put(start = "", end = ""): void {
    const [a, asked] = [numberOf(start), numberOf(end)];
    note = undefined;
    if (a !== undefined && !isOpen(a)) return refuse(a, asked);
    const { end: b, wall: stop } = a !== undefined && asked !== undefined && asked > a ? reachOf(a, asked) : { end: asked, wall: undefined };
    chosen = a === undefined ? {} : { a, ...(b !== undefined && (inDays ? b >= a : b > a) && { b }) };
    anchor = a !== undefined && chosen.b === undefined ? a : undefined;
    live = before = undefined;
    wall = stop;
    focusDay = a ?? focusDay;
  }
  /** A first day from the page that can't be taken: it stands in its field as if typed, says why, and is not chosen. */
  function refuse(a: number, asked?: number): void {
    const why = whyOf(a);
    chosen = asked !== undefined && isOpen(asked) ? { b: asked } : {};
    anchor = live = before = wall = undefined;
    focusDay = a;
    wrongWords(0, why);
    texts[0]!.value = formatDay(fromDayNumber(a), locale);
    isos[0]!.value = "";
    fields[0]?.setWrong(why);
  }
  function restart(start: string, end: string): void {
    drop();
    calmFields();
    put(start, end);
    goTo(focusDay);
    settle();
  }
  onReset(root, signal, () => texts, () => restart(started[0]!, started[1]!));
  onReturn(root, signal, () => {
    const { a, b } = chosen;
    if (texts.every((text, i) => text.value === ([a, b][i] === undefined ? "" : formatDay(fromDayNumber([a, b][i]!), locale)))) return;
    typed(0, true);
  });

  // ---- the first month
  const sunday = dayNumber({ y: 2026, m: 11, d: 1 });
  for (let i = 0; i < 7; i++) week.append(Object.assign(make("weekday", {}, "span"), { textContent: words(sunday + ((weekStart + i) % 7), { weekday: "short" }) }));
  root.append(corner);
  function measure(): void {
    size = stage.getBoundingClientRect();
    radius = corner.getBoundingClientRect().width;
    mirrored = isMirrored();
  }
  put(started[0], started[1]);
  root.setAttribute("data-xpui-ready", "");
  measure();
  const firstMonth = fromDayNumber(chosen.a ?? Math.max(today, earliest === -Infinity ? today : earliest));
  focusDay = chosen.a ?? dayNumber(firstMonth);
  show(firstMonth.y, firstMonth.m);
  write();
  const { a, b } = seen();
  if (a !== undefined) {
    aim = { from: a, to: (b ?? a) + 1 };
    shape.set({ ...aim, open: amountOf(chosen) > 0 ? 1 : 0 });
  } else draw();
  if (early) {
    texts.forEach((text, i) => (text.value = typedEarly[i]!));
    typed(0, true);
  }
  if (view.ResizeObserver) {
    const watch = new view.ResizeObserver(() => {
      measure();
      draw();
      writeLine(1, true); // the words that fit may be others at this width
    });
    watch.observe(stage);
    watch.observe(corner);
    signal.addEventListener("abort", () => watch.disconnect());
  }

  signal.addEventListener("abort", () => {
    clearTimeout(holding);
    clearTimeout(turning);
    root.removeAttribute("data-xpui-ready");
    root.removeAttribute("data-xpui-held");
    stage.replaceChildren();
    week.replaceChildren();
    count.removeAttribute("data-xpui-days");
    counted.replaceChildren();
    room.remove();
    corner.remove();
    for (const one of [lineA, lineB]) one.textContent = "";
    probe.remove();
    said.textContent = "";
    for (const step of steps) step.removeAttribute("aria-disabled");
    texts.forEach((text, i) => {
      text.name = isos[i]!.name;
      if (!wrongNow[i]) text.value = isos[i]!.value;
      text.removeAttribute("placeholder");
      text.setCustomValidity("");
      summaries[i]!.remove();
      isos[i]!.remove();
    });
  });

  return {
    /** The chosen days as `2026-12-24`, or an empty text, and how many nights and days that is. */
    value: (): ReturnType<typeof detail> => detail(),
    /** Sets the days from the page, as a form that is reset does. Nothing is announced. */
    set: (start?: string, end?: string): void => restart(start ?? "", end ?? ""),
    /** Days that can't be chosen, besides those the options name. A stretch that is chosen already stays. */
    disable(rule: ((day: Ymd) => boolean) | undefined): void {
      extra = rule;
      paint();
    },
  };
});
