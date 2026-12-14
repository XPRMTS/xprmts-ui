import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { createTurn } from "../../behaviours/turn.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs, times } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = { max: 99 };

/** What shows for a count: the number, or the largest one with a plus. */
export const labelOf = (count: number, max: number): string => (count > max ? `${max}+` : String(count));

/** On the root, with `detail.count`, once the number has changed. */
export const CHANGE = "xpui-count-badge-change";

/** Quick presses are one change to a screen reader: it hears the number that stays. */
const SAID_MS = 600;
/** The figure changes as its ink is almost gone (the share of the edge's way), so the stamp is never blank: the spring's last tenth would crawl. */
const COVERED = 0.9;

export interface SetOptions {
  /** `false` where nobody asked for the change, as in the demo: a screen reader hears nothing. */
  readonly say?: boolean;
}

/** The struck figure of every stamp in here changes together, behind one edge, as the stamp lifts and lands. */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const all = (name: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(`.xpui-count-badge__${name}`)];
  const [texts, rooms, saids] = [all("text"), all("room"), all("said")];
  const noun = root.getAttribute("data-xpui-noun") ?? "";
  let max = Number.isFinite(options.max) && options.max >= 1 ? Math.trunc(options.max) : defaults.max;
  const start = Math.max(0, Math.trunc(Number(root.getAttribute("data-xpui-count"))) || 0);
  const first = { texts: texts.map((one) => one.textContent), rooms: rooms.map((one) => one.textContent), saids: saids.map((one) => one.textContent), empty: root.hasAttribute("data-xpui-empty") };
  let count = start;
  let said: ReturnType<typeof setTimeout> | undefined;

  const empty = (on: boolean): void => (on ? root.setAttribute("data-xpui-empty", "") : root.removeAttribute("data-xpui-empty"));
  const draw = (): void => {
    if (count === 0) return; // an empty stamp goes soft and keeps the figure it had
    const [text, wide] = [labelOf(count, max), `${max}+`];
    for (const one of texts) one.textContent = text;
    for (const one of rooms) one.textContent = wide;
    // with less movement the figure is simply new, and comes in softly by its own light
    if (motion.reduced) for (const one of texts) one.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: times.tint, easing: "linear" });
  };
  const turn = createTurn(
    { root, motion, signal },
    { property: "--xpui-count-badge-cut", spring: springs.turn, width: () => texts[0]?.offsetHeight ?? 0, covered: () => COVERED, swap: draw, due: () => count > 0 && texts[0]?.textContent !== labelOf(count, max) },
  );

  function set(next: number, { say = true }: SetOptions = {}): void {
    if (signal.aborted || !Number.isFinite(next)) return; // the page's number is not one: what stands is still true
    const [was, now] = [count, Math.max(0, Math.trunc(next))];
    if (now === was) return;
    count = now;
    for (const one of saids) one.textContent = now > 0 ? `${labelOf(now, max)} ${noun}` : "";
    empty(now === 0);
    if (was === 0) {
      turn.stop();
      draw();
      turn.uncover(); // it is struck on: down from where it was lifted
    } else if (now > 0 && labelOf(now, max) !== labelOf(was, max)) turn.cover(); // a busy turn asks again when it is home (`due`)
    root.dispatchEvent(new CustomEvent(CHANGE, { detail: { count: now } }));
    clearTimeout(said);
    if (say) said = setTimeout(() => announce(root, now > 0 ? `${labelOf(now, max)} ${noun}` : `0 ${noun}`), SAID_MS);
  }

  empty(start === 0); // a server's 0 is hidden from the first frame, and the figure it wrote stays under it
  prepareAnnounce({ root, signal });
  mountButtons(root, signal);
  for (const one of rooms) one.textContent = `${max}+`;
  root.addEventListener(
    "click",
    ({ target }) => {
      const step = (target as Element | null)?.closest?.("[data-xpui-count-step]")?.getAttribute("data-xpui-count-step");
      const by = Number(step);
      if (step) set(step === "clear" ? 0 : Number.isFinite(by) ? count + by : count);
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    clearTimeout(said);
    texts.forEach((one, i) => (one.textContent = first.texts[i]!));
    rooms.forEach((one, i) => (one.textContent = first.rooms[i]!));
    saids.forEach((one, i) => (one.textContent = first.saids[i]!));
    empty(first.empty);
  });

  return {
    /** The number: whole and from 0. More or less than before, the stamp lifts and lands once. 0 hides it. A number that is not one changes nothing. */
    set,
    add: (by = 1, say?: SetOptions): void => set(count + by, say),
    clear: (say?: SetOptions): void => set(0, say),
    /** Change the display limit without changing the unread count or recreating the host. */
    setMax(next: number): void {
      if (signal.aborted || !Number.isFinite(next) || next < 1 || Math.trunc(next) === max) return;
      const before = labelOf(count, max);
      max = Math.trunc(next);
      for (const one of rooms) one.textContent = `${max}+`;
      if (!count || labelOf(count, max) === before) return;
      for (const one of saids) one.textContent = `${labelOf(count, max)} ${noun}`;
      turn.stop();
      draw();
    },
    /** The number it counts, whatever it shows: past the largest figure it still knows. */
    count: (): number => count,
    /** Back to the number it was mounted with. */
    reset: (): void => set(start, { say: false }),
  };
});
