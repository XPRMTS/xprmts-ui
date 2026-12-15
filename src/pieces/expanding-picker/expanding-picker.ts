import { createLight } from "../../behaviours/light.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs, times } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { FAR, onPull } from "./pull.ts";

export { spreadAccent } from "./spread.ts";

export const defaults = {};

/** How much a slice widens under a pointer, in px. */
const NEAR = 16;
/** A field this close to the finger is put under it. Further away it runs there first. */
const CAUGHT = 0.16;
/** Words keep this many px from a cut. */
const TO_THE_CUT = 12;
/** The new colour has crossed the button by then, and the page may follow. */
const CROSSED_MS = 210;

/** The events, for a page that imports this: another one is open; the button was pressed, and nothing is decided; it is in use. */
export const OPEN = "xpui-expanding-picker-open";
export const CHOOSE = "xpui-expanding-picker-choose";
export const CHOSEN = "xpui-expanding-picker-chosen";

/** What every event says about the thing it is about. */
export interface Chosen {
  readonly value: string;
  readonly name: string;
  /** The library's accent that it stands for. A thing with a colour of its own, or with none, has no accent. */
  readonly accent: string | undefined;
}
export interface Asked extends Chosen {
  /** The picker waits for this, and says "Try again" if it fails. Call it while the event is being handled. */
  waitUntil(work: Promise<unknown>): void;
}

let copies = 0;

/** In px of the page. The box of a text that breaks is as wide as it may get, whatever its lines are. */
function longestLine(text: HTMLElement): number {
  const range = text.ownerDocument.createRange();
  const lines = Array.from(text.children).flatMap((part) => {
    range.selectNodeContents(part);
    return Array.from(range.getClientRects(), ({ width }) => width);
  });
  const { width } = text.getBoundingClientRect();
  return width > 0 ? Math.max(0, ...lines) * (text.offsetWidth / width) : 0;
}

/**
 * One thing is open, and the others stand at its edge as thin slices. Pull or tap one and it opens. Nothing is chosen until
 * the button is pressed, and the page may take its time to say yes, or say no.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const part = <Kind extends HTMLElement>(name: string, inside: ParentNode = root): Kind | null => inside.querySelector<Kind>(`.xpui-expanding-picker__${name}`);
  const choice = part("choice")!;
  const fields = [...choice.querySelectorAll<HTMLElement>(".xpui-expanding-picker__field")];
  const radios = fields.map((field) => part<HTMLInputElement>("radio", field)!);
  const words = fields.map((field) => part("words", field));
  const names = fields.map((field) => part("name", field)?.textContent?.trim() ?? "");
  const count = part("count"); // hidden from a screen reader: the radio buttons say it
  const status = part("status");
  const inUse = part("in-use");
  const trigger = part("choose");
  const namesItself = !inUse?.id;

  const openNow = (): number => Math.max(0, radios.findIndex((radio) => radio.checked));
  /** The one in use is the one the form falls back to: it survives a reset and a new mount. -1: nothing has been chosen yet. */
  const usedNow = (): number => radios.findIndex((radio) => radio.defaultChecked);
  let current = openNow();
  let near = -1;
  /** From which share of the way on the words of a field have room. */
  let rooms: readonly number[] = [];
  if (radios[current]) radios[current]!.checked = true; // what is seen open is what the form sends

  const rests = trigger !== null && current === usedNow();
  // without a script it says "Choose" and sends the form. With one it starts at rest, and not with a movement
  if (rests) {
    trigger.setAttribute("data-xpui-snap", "");
    trigger.setAttribute("data-xpui-state", "resting");
    trigger.setAttribute("aria-disabled", "true");
    requestAnimationFrame(() => trigger.removeAttribute("data-xpui-snap"));
  }
  const button = trigger ? mountButton(trigger) : undefined;

  const row = createSprings(
    { root, motion, signal },
    Object.fromEntries(fields.flatMap((_, i) => [[`open${i}`, i === current ? 1 : 0], [`near${i}`, 0]])) as Record<string, number>,
    (now) => {
      for (const [i, field] of fields.entries()) {
        field.style.setProperty("--xpui-expanding-picker-open", String(now[`open${i}`]));
        field.style.setProperty("--xpui-expanding-picker-near", String(now[`near${i}`]));
      }
    },
  );
  const light = createLight(fields.map((field) => ({ layer: part("deep", field)! })), signal);

  /** The page said no to the one that is open, and the button says "Try again". */
  let hasFailed = false;
  const place = (): string => (hasFailed && count?.getAttribute("data-xpui-failed")) || (count?.getAttribute("data-xpui-words") ?? "").replace("{at}", String(current + 1)).replace("{all}", String(fields.length));
  let said = "";
  let saying: ReturnType<typeof setTimeout> | undefined;

  /** "1 of 4", or the name of the slice that is pointed at. One is gone before the other comes. */
  function say(words: string): void {
    if (!count || words === said) return;
    const first = said === "";
    said = words;
    if (first) return void (count.textContent = words);
    count.setAttribute("data-xpui-out", "");
    saying ??= setTimeout(() => {
      saying = undefined;
      count.textContent = said;
      count.removeAttribute("data-xpui-out");
    }, times.press);
  }

  /** What the button is about, whose colour it has on, and whose its slice still carries from the press until it is back. */
  let told = -1;
  let worn = -1;
  let carried: number | undefined;

  /** What the picker tells while `at` is the one that would open. Words that have no room to stand in stay away. */
  function tell(at: number, hasRoom = true): void {
    for (const [i, field] of fields.entries()) field.setAttribute("data-xpui-told", String(i === at && hasRoom));
    const pointed = near >= 0 && near !== at ? near : at;
    say(pointed === current ? place() : names[pointed]!);
    dress((told = at));
    button?.setResting(at === usedNow());
  }

  /** The button wears the colour of what it is about and never the page's: under a finger, on its slice, and on the block beneath. */
  function dress(at: number): void {
    const one = carried ?? at;
    if (!trigger || one === worn) return;
    const { accent } = about(one);
    const own = root.ownerDocument.defaultView?.getComputedStyle(fields[one]!).getPropertyValue("--xpui-expanding-picker-colour").trim();
    undress();
    worn = one;
    if (own) {
      trigger.style.setProperty("--xpui-expanding-picker-colour", own);
      trigger.setAttribute("data-xpui-own", "");
    } else if (accent) trigger.setAttribute("data-xpui-accent", accent);
  }
  function undress(): void {
    worn = -1;
    trigger?.style.removeProperty("--xpui-expanding-picker-colour");
    for (const name of ["data-xpui-own", "data-xpui-accent"]) trigger?.removeAttribute(name);
  }

  /** The slice is back when the work is over and nothing of it is left to see, however long that takes on this page. */
  const back = new MutationObserver(() => {
    const isOn = /^(working|done)$/.test(trigger!.getAttribute("data-xpui-state") ?? "");
    const isLeft = ["share", "breath"].some((name) => Number(trigger!.style.getPropertyValue(`--xpui-button-${name}`)) !== 0);
    if (asking || isOn || isLeft) return;
    back.disconnect();
    carried = undefined;
    dress(told);
  });
  function carry(at: number): void {
    carried = at;
    dress(at);
    if (trigger) back.observe(trigger, { attributeFilter: ["style", "data-xpui-state"] });
  }

  function widen(at: number): void {
    if (at === near) return;
    near = at;
    row.to(Object.fromEntries(fields.map((_, i) => [`near${i}`, i === at && i !== current ? NEAR : 0])), springs.touch);
    tell(current);
  }

  /** The row while `at` is open for a share of the way, and the current one for the rest. */
  const sharedBy = (at: number, share: number): Record<string, number> =>
    Object.fromEntries(fields.flatMap((_, i) => [[`open${i}`, i === current ? 1 - share : i === at ? share : 0], [`near${i}`, 0]]));

  function settle(): void {
    row.to(sharedBy(current, 0), springs.turn);
    near = -1;
    tell(current);
  }

  const send = <Detail>(name: string, detail: Detail, cancelable = false): boolean =>
    root.dispatchEvent(new CustomEvent(name, { bubbles: true, cancelable, detail }));
  const about = (at: number): Chosen => ({ value: radios[at]!.value, name: names[at]!, accent: fields[at]!.getAttribute("data-xpui-accent") ?? undefined });

  /** The form says what is open: a tap, the arrow keys, a pull and a script all go through it. */
  function read(): void {
    const before = current;
    current = openNow();
    if (radios[current]) radios[current]!.checked = true;
    if (current !== before && !asking) {
      button?.reset(); // "Try again" was about the other one
      hasFailed = false;
    }
    settle();
    if (current !== before) send(OPEN, about(current));
  }
  function pick(at: number): void {
    if (at === current) return settle();
    const hadFocus = choice.matches(":focus-within");
    radios[at]!.click();
    if (hadFocus) radios[at]!.focus({ preventScroll: true });
  }

  /** How wide the deep part of an open field gets, worked out from the row: the field itself may still be on its way. */
  function measure(): void {
    const view = root.ownerDocument.defaultView;
    const styles = view?.getComputedStyle(choice);
    const px = (name: string): number => parseFloat(styles?.getPropertyValue(name) ?? "") || 0;
    const thin = px("--xpui-expanding-picker-thin");
    const open = choice.offsetWidth - (fields.length - 1) * (thin + px("--xpui-gap-cut")) - thin;
    rooms = words.map((text) => (text && open > 0 ? (parseFloat(view!.getComputedStyle(text).getPropertyValue("inset-inline-start")) + longestLine(text) + TO_THE_CUT) / open : 0));
  }

  const pull = onPull(choice, fields.length, signal, {
    at: (event) => fields.findIndex((field) => field.contains(event.target as Node)),
    current: () => current,
    near: widen,
    hold(at) {
      measure();
      choice.setAttribute("data-xpui-held", "");
      choice.removeAttribute("data-xpui-keys");
      light.hold(at);
    },
    follow: light.follow,
    show(towards, share) {
      const wanted = Object.entries(sharedBy(towards, share));
      const isCaught = ([name, value]: [string, number]): boolean => name.startsWith("open") && Math.abs(value - row.now[name]!) < CAUGHT;
      row.to(Object.fromEntries(wanted.filter((one) => !isCaught(one))), springs.track);
      row.set(Object.fromEntries(wanted.filter(isCaught)));
      near = -1;
      const told = share > FAR ? towards : current;
      tell(told, (told === current ? 1 - share : share) >= rooms[told]!);
    },
    leave({ towards, isTap }) {
      choice.removeAttribute("data-xpui-held");
      light.leave();
      if (towards !== undefined) pick(towards);
      else if (!isTap) settle();
    },
  });

  choice.addEventListener("change", read, { signal });
  choice.addEventListener("keydown", (event) => {
    choice.setAttribute("data-xpui-keys", ""); // WebKit forgets :focus-visible when an arrow key goes to the next radio button
    const end = event.key === "Home" ? 0 : event.key === "End" ? radios.length - 1 : undefined;
    if (end === undefined) return;
    event.preventDefault();
    radios[end]!.focus();
    pick(end);
  }, { signal });
  root.addEventListener("reset", () => void setTimeout(() => signal.aborted || read()), { signal });

  /** Says which one is in use, to the form and to a screen reader. -1: none. */
  function use(at: number): void {
    for (const [i, radio] of radios.entries()) {
      const { checked } = radio;
      radio.defaultChecked = i === at; // this alone would also move the open one
      radio.checked = checked;
    }
    describe(at);
  }
  function describe(at: number): void {
    if (!inUse) return;
    inUse.id ||= `xpui-expanding-picker-in-use-${++copies}`;
    for (const [i, radio] of radios.entries()) {
      if (i === at) radio.setAttribute("aria-describedby", inUse.id);
      else radio.removeAttribute("aria-describedby");
    }
  }
  function hear(outcome: "chosen" | "failed", at: number): void {
    if (status) status.textContent = (status.getAttribute(`data-xpui-${outcome}`) ?? "").replace("{name}", names[at]!);
  }

  let asking = false;
  let crossing: ReturnType<typeof setTimeout> | undefined;

  function finish(at: number): void {
    carry(at);
    use(at);
    hear("chosen", at);
    button?.done();
    button?.setResting(current === at);
    clearTimeout(crossing);
    crossing = setTimeout(() => void send(CHOSEN, about(at)), CROSSED_MS);
  }

  root.addEventListener("submit", (event) => {
    if (asking) return event.preventDefault();
    const at = current;
    const work: Promise<unknown>[] = [];
    let isOver = false;
    const waitUntil = (one: Promise<unknown>): void => {
      if (isOver) throw new Error("waitUntil() is for while the event is being handled: call it before the first await");
      work.push(one);
    };
    const isWanted = send(CHOOSE, { ...about(at), waitUntil } satisfies Asked, true);
    isOver = true;
    if (isWanted && work.length === 0 && root.hasAttribute("action")) return; // the browser sends it
    event.preventDefault();
    if (!isWanted) return void Promise.allSettled(work);
    if (status) status.textContent = "";
    if (work.length === 0) return finish(at);
    asking = true;
    carry(at);
    hasFailed = false;
    tell(current);
    button?.setWorking(true);
    Promise.all(work).then(() => true, () => false).then((isDone) => {
      asking = false;
      if (signal.aborted) return;
      if (isDone) return finish(at);
      hear("failed", at);
      if (current !== at) pick(at); // someone has looked at another one meanwhile, and "Try again" is about this one
      button?.fail();
      hasFailed = true;
      tell(current);
    });
  }, { signal });

  describe(usedNow());
  tell(current);
  signal.addEventListener("abort", () => {
    clearTimeout(saying);
    clearTimeout(crossing);
    back.disconnect();
    button?.destroy();
    undress();
    if (rests) for (const name of ["data-xpui-snap", "data-xpui-state", "aria-disabled"]) trigger.removeAttribute(name);
    if (count) {
      count.textContent = "";
      count.removeAttribute("data-xpui-out");
    }
    if (status) status.textContent = "";
    if (inUse && namesItself) inUse.id = "";
    for (const radio of radios) radio.removeAttribute("aria-describedby");
    for (const name of ["data-xpui-held", "data-xpui-keys"]) choice.removeAttribute(name);
    for (const field of fields) {
      field.removeAttribute("data-xpui-told");
      for (const name of ["open", "near"]) field.style.removeProperty(`--xpui-expanding-picker-${name}`);
    }
  });

  const indexOf = (value: string): number => radios.findIndex((radio) => radio.value === value);
  return {
    /** Every value, in the order of the row. */
    values: radios.map((radio) => radio.value) as readonly string[],
    /** The value of the one that is open. */
    get opened(): string | undefined {
      return radios[current]?.value;
    },
    /** The value of the one in use, or nothing as long as none has been chosen. */
    get used(): string | undefined {
      return radios[usedNow()]?.value;
    },
    /** Opens one by its value, as a tap on its slice does. */
    open(value: string): void {
      const at = indexOf(value);
      if (at >= 0 && !signal.aborted) pick(at);
    },
    /** Says which one is in use, when the page knows it from somewhere else. Without a value: none. */
    use(value?: string): void {
      const at = value === undefined ? -1 : indexOf(value);
      if (signal.aborted || (value !== undefined && at < 0)) return;
      use(at);
      tell(current);
    },
    /** Shows one as a pull would, all the way or a share of it, and tells the page nothing. Without a value it goes back. */
    peek(value?: string, share = 1): void {
      if (signal.aborted || pull.isOn()) return;
      const at = value === undefined ? current : indexOf(value);
      if (at === current) return settle();
      if (at < 0) return;
      row.to(sharedBy(at, share), springs.turn);
      near = -1;
      tell(share > FAR ? at : current);
    },
  };
});
