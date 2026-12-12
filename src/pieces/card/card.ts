import { createLight } from "../../behaviours/light.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount, type PieceContext } from "../../core/runtime/index.ts";
import { springs, times } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { mountButtons } from "../button/inside.ts";
import { wear } from "./spread.ts";

export { spreadAccent } from "./spread.ts";

export const defaults = {};

/** A press that moves further than this many px is a pull. */
const SLOP = 4;
/** A slice opens when it is let go past this part of the way, or sooner with a flick. */
const FAR = 0.3;
const FLICK = { share: 0.06, ms: 260 } as const;
/** How much a slice widens under a pointer, in px. */
const NEAR = 16;
/** A field this close to the finger is put under it. Further away it runs there first. */
const CAUGHT = 0.16;
/** Words keep this many px from a cut. */
const TO_THE_CUT = 12;
/** The new colour has crossed the button by then. */
const CROSSED_MS = 210;
const SEEN_MS = 150;

interface Choosing {
  /** Opens a colour by its value, as a tap on its slice does. */
  open(value: string): void;
  /** Says which colour is in use, when the page took one from somewhere else. */
  use(value: string): void;
  /** Shows a colour as a pull would, all the way or a share of it, and tells the page nothing. Without a value it goes back. */
  peek(value?: string, share?: number): void;
}

/**
 * A card stays still, unless it holds a choice: then the colours stand at its edge as thin slices. Pull or tap one and it
 * opens. Nothing is chosen until the button is pressed.
 */
export const mount = createMount(defaults, (context): Choosing => {
  const { root, signal } = context;
  const trigger = root.querySelector<HTMLElement>(".xpui-card__choose");
  const inUse = root.querySelector<HTMLInputElement>(".xpui-card__radio:checked")?.defaultChecked;
  // without a script it says "Choose" and sends the form. With one it starts at rest, and not with a movement
  if (trigger && inUse) {
    trigger.setAttribute("data-xpui-snap", "");
    trigger.setAttribute("data-xpui-state", "resting");
    trigger.setAttribute("aria-disabled", "true");
    requestAnimationFrame(() => trigger.removeAttribute("data-xpui-snap"));
  }
  mountButtons(root, signal);
  signal.addEventListener("abort", () => {
    if (inUse) for (const name of ["data-xpui-snap", "data-xpui-state", "aria-disabled"]) trigger?.removeAttribute(name);
  });
  const link = root.querySelector<HTMLElement>(".xpui-card__link");
  if (link) answer(link, signal);
  const choice = root.querySelector<HTMLElement>(".xpui-card__choice");
  return choice ? choose(context, choice) : { open() {}, use() {}, peek() {} };
});

/** A short tap is over before anyone has seen it: its answer stays a moment longer. */
function answer(link: HTMLElement, signal: AbortSignal): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let since = 0;
  const close = (): void => link.removeAttribute("data-xpui-held");
  onTouch(link, signal, {
    press() {
      clearTimeout(timer);
      since = performance.now();
      link.setAttribute("data-xpui-held", "");
    },
    release: () => void (timer = setTimeout(close, Math.max(0, SEEN_MS - (performance.now() - since)))),
  }, ["Enter"]);
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    close();
  });
}

function choose({ root, motion, signal }: PieceContext<object>, choice: HTMLElement): Choosing {
  const fields = [...choice.querySelectorAll<HTMLElement>(".xpui-card__field")];
  const radios = fields.map((field) => field.querySelector<HTMLInputElement>(".xpui-card__radio")!);
  const names = fields.map((field) => field.querySelector(".xpui-card__name")?.textContent ?? "");
  const trigger = root.querySelector<HTMLElement>(".xpui-card__choose");
  const button = trigger ? mountButton(trigger) : undefined;

  const indexOf = (is: (radio: HTMLInputElement) => boolean): number => Math.max(0, radios.findIndex(is));
  /** The one in use is the one the form falls back to: it survives a reset and a new mount. */
  const usedNow = (): number => indexOf((radio) => radio.defaultChecked);
  let current = indexOf((radio) => radio.checked);
  let near = -1;
  let pull: { x: number; width: number; readonly rooms: readonly number[]; readonly hit: number; readonly since: number; readonly pointer: number; moved: boolean; towards: number; share: number } | undefined;
  let swallow = false;

  const row = createSprings(
    { root, motion, signal },
    Object.fromEntries(fields.flatMap((_, i) => [[`open${i}`, i === current ? 1 : 0], [`near${i}`, 0]])) as Record<string, number>,
    (now) => {
      for (const [i, field] of fields.entries()) {
        field.style.setProperty("--xpui-card-open", String(now[`open${i}`]));
        field.style.setProperty("--xpui-card-near", String(now[`near${i}`]));
      }
    },
  );
  const light = createLight(fields.map((field) => ({ layer: field.querySelector<HTMLElement>(".xpui-card__deep")! })), signal);

  const count = root.querySelector<HTMLElement>(".xpui-card__count"); // hidden from a screen reader: the radio buttons say it
  const place = (): string => (count?.getAttribute("data-xpui-words") ?? "").replace("{at}", String(current + 1)).replace("{all}", String(fields.length));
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

  /** What the card tells while `at` is the one that would open. A name that has no room to stand in stays away. */
  function tell(at: number, hasRoom = true): void {
    for (const [i, field] of fields.entries()) field.setAttribute("data-xpui-told", String(i === at && hasRoom));
    const pointed = near >= 0 && near !== at ? near : at;
    say(pointed === current ? place() : names[pointed]!);
    button?.setResting(at === usedNow());
  }

  function widen(at: number): void {
    near = at;
    row.to(Object.fromEntries(fields.map((_, i) => [`near${i}`, i === at && i !== current ? NEAR : 0])), springs.touch);
    tell(current);
  }

  /** The row while `at` is open for a share of the way, and the current one for the rest. */
  const sharedBy = (at: number, share: number): Record<string, number> =>
    Object.fromEntries(fields.flatMap((_, i) => [[`open${i}`, i === current ? 1 - share : i === at ? share : 0], [`near${i}`, 0]]));

  function settle(): void {
    row.to(Object.fromEntries(fields.map((_, i) => [`open${i}`, i === current ? 1 : 0])), springs.turn);
    widen(-1);
  }

  /** The form says what is open: a tap, the arrow keys, a pull and a script all go through it. */
  function read(): void {
    const before = current;
    current = indexOf((radio) => radio.checked);
    settle();
    if (current !== before) root.dispatchEvent(new CustomEvent("xpui-card-open", { bubbles: true, detail: { value: radios[current]!.value } }));
  }
  function pick(at: number): void {
    if (at === current) return settle();
    radios[at]!.click();
  }

  const styleOf = (element: Element): CSSStyleDeclaration | undefined => root.ownerDocument.defaultView?.getComputedStyle(element);
  const isRtl = (): boolean => styleOf(choice)?.direction === "rtl";
  const fieldAt = (event: Event): number => fields.findIndex((field) => field.contains(event.target as Node));

  /** Pulls the neighbour in, or the slice that was taken hold of. Half the width is all the way. */
  function drag(event: PointerEvent): void {
    if (!pull) return;
    const moved = (event.clientX - pull.x) * (isRtl() ? -1 : 1);
    if (!pull.moved) {
      if (Math.abs(moved) <= SLOP) return;
      pull.moved = true;
      choice.setPointerCapture(event.pointerId);
    }
    const step = moved < 0 ? 1 : -1;
    const towards = Math.sign(pull.hit - current) === step ? pull.hit : current + step;
    const share = towards in fields ? Math.min(1, Math.abs(moved) / (pull.width / 2)) : 0;
    Object.assign(pull, { towards: share > 0 ? towards : current, share });

    const wanted = Object.entries(sharedBy(towards, share));
    const isCaught = ([name, value]: [string, number]): boolean => name.startsWith("open") && Math.abs(value - row.now[name]!) < CAUGHT;
    row.to(Object.fromEntries(wanted.filter((one) => !isCaught(one))), springs.track);
    row.set(Object.fromEntries(wanted.filter(isCaught)));
    near = -1;
    const told = share > FAR ? towards : current;
    tell(told, (told === current ? 1 - share : share) >= pull.rooms[told]!);
  }

  function letGo(done: boolean): void {
    if (!pull) return;
    const { moved, towards, share, since } = pull;
    pull = undefined;
    choice.removeAttribute("data-xpui-held");
    light.leave();
    if (!moved) return done ? undefined : settle(); // a tap: the click does the rest
    swallow = true;
    setTimeout(() => (swallow = false)); // the click of a pull comes at once, or not at all
    const flicked = share > FLICK.share && performance.now() - since < FLICK.ms;
    if (done && (share > FAR || flicked)) pick(towards);
    else settle();
  }

  choice.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const hit = fieldAt(event);
    const { width } = choice.getBoundingClientRect();
    const open = fields[current]!.querySelector(".xpui-card__deep")!.getBoundingClientRect().width;
    const rooms = fields.map((field) => {
      const name = field.querySelector<HTMLElement>(".xpui-card__name");
      return name ? (parseFloat(styleOf(name)?.getPropertyValue("inset-inline-start") ?? "") + name.offsetWidth + TO_THE_CUT) / open : 0;
    });
    pull = { x: event.clientX, width, rooms, hit, since: performance.now(), pointer: event.pointerId, moved: false, towards: current, share: 0 };
    choice.setAttribute("data-xpui-held", "");
    choice.removeAttribute("data-xpui-keys");
    light.hold(event);
    widen(hit);
  }, { signal });
  choice.addEventListener("pointermove", (event) => {
    if (pull?.pointer === event.pointerId) {
      drag(event);
      light.follow(event);
    } else if (event.pointerType !== "touch" && fieldAt(event) !== near) widen(fieldAt(event));
  }, { signal });
  choice.addEventListener("pointerleave", ({ pointerType }) => {
    if (pointerType !== "touch" && !pull?.moved) widen(-1);
  }, { signal });
  for (const end of ["pointerup", "pointercancel"] as const) {
    root.ownerDocument.addEventListener(end, (event) => {
      if (event.pointerId === pull?.pointer) letGo(end === "pointerup");
    }, { signal, capture: true });
  }
  choice.addEventListener("click", (event) => {
    if (swallow && event.isTrusted) event.preventDefault();
  }, { signal, capture: true });
  choice.addEventListener("dragstart", (event) => event.preventDefault(), { signal });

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

  function use(at: number): void {
    for (const [i, radio] of radios.entries()) {
      const { checked } = radio;
      radio.defaultChecked = i === at; // this alone would also move the open one
      radio.checked = checked;
    }
  }

  let crossing: ReturnType<typeof setTimeout> | undefined;
  root.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = radios[current]!.value;
    const accent = fields[current]!.getAttribute("data-xpui-accent");
    const slice = trigger?.querySelector(".xpui-cut__slice");
    if (accent && slice) wear(slice, accent);
    use(current);
    button?.done();
    button?.setResting(true);

    clearTimeout(crossing);
    crossing = setTimeout(() => {
      // a page that takes the colour itself says so with preventDefault
      const taken = new CustomEvent("xpui-card-choose", { bubbles: true, cancelable: true, detail: { value, accent } });
      if (root.dispatchEvent(taken) && accent) wear(root, accent);
      crossing = setTimeout(() => slice?.removeAttribute("data-xpui-accent"), times.base);
    }, CROSSED_MS);
  }, { signal });

  tell(current);
  signal.addEventListener("abort", () => {
    clearTimeout(saying);
    clearTimeout(crossing);
    if (count) {
      count.textContent = "";
      count.removeAttribute("data-xpui-out");
    }
    for (const name of ["data-xpui-held", "data-xpui-keys"]) choice.removeAttribute(name);
    for (const field of fields) {
      field.removeAttribute("data-xpui-told");
      for (const name of ["open", "near"]) field.style.removeProperty(`--xpui-card-${name}`);
    }
  });

  return {
    open(value) {
      if (signal.aborted) return;
      const at = radios.findIndex((radio) => radio.value === value);
      if (at >= 0) pick(at);
    },
    use(value) {
      const at = radios.findIndex((radio) => radio.value === value);
      if (at < 0 || signal.aborted) return;
      use(at);
      tell(current);
    },
    peek(value, share = 1) {
      if (signal.aborted || pull) return;
      const at = value === undefined ? current : radios.findIndex((radio) => radio.value === value);
      if (at === current) return settle();
      if (at < 0) return;
      row.to(sharedBy(at, share), springs.turn);
      near = -1;
      tell(share > FAR ? at : current);
    },
  };
}
