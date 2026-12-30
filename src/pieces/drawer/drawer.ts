import type { Reason } from "../../behaviours/dismiss.ts";
import { millisecondsOf } from "../../behaviours/springs.ts";
import { createMount, everyFrame } from "../../core/runtime/index.ts";
import { springMotion, type SpringState } from "../../core/spring.ts";
import { springs, times } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { mountButtons } from "../button/inside.ts";
import { createModal, fitRoom, isCloser, ownId, reach } from "../dialog/modal.ts";
import { mountSegmentedSwitches } from "../segmented-switch/inside.ts";

export const defaults = {
  /** A press on the page around it closes it. */
  outside: true,
};

/** Its main button was pressed, or Enter in a field. `preventDefault()` keeps it open, and so does `button.setWorking(true)` in the listener. Detail: `{ form }` */
export const SEND = "xpui-drawer-send";
/** Fires on open and at the start of closing. Detail: `{ open, reason }`. */
export const TOGGLE = "xpui-drawer-toggle";

/** Why it closed: what a layer says, "Close", its main button, the hand that threw it out, or a script. */
export type Closed = Reason | "close" | "send" | "pull" | "call";

/** Pulled further than this share of its way out, letting go closes it. */
const FAR = 0.34;
/** So fast, in px in a millisecond, it closes from almost anywhere: a flick. */
const FLICK = { speed: 0.55, from: 0.03 } as const;
/** Pulled back at that speed it stays, however far out it was. */
const BACK = -0.2;
/** The wrong way it gives, and no more than this share. */
const GIVES = 0.05;
/** A press that moves less, in px, is a tap. */
const TAP = 4;
/** A hand that has rested this long before it lets go throws nothing. */
const RESTED_MS = 80;
/** The way out is its own size and this much more, so that nothing of it is left at the edge. As in the stylesheet, in px. */
const BEYOND = 20;
/** Out of sight. The spring takes as long again for the rest. */
const GONE = 0.995;

interface Pull {
  readonly pointer: number;
  /** Own pixels to one of the screen, where a part of the page is zoomed. */
  readonly scale: number;
  /** Where the hand would be with the drawer all the way in. */
  readonly origin: number;
  /** Along which axis, and which way is out. */
  readonly way: Way;
  readonly size: number;
  readonly onGrip: boolean;
  last: number;
  since: number;
  speed: number;
  moved: number;
}
interface Way {
  readonly axis: "clientX" | "clientY";
  readonly sign: number;
}

/**
 * One surface at the edge of the page, pulled by the short line in it or by its head. A native `<dialog>` over the page, or one
 * that stands open in a place of its own. The stylesheet says which edge it is at; here it only goes in and out.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const find = <Part extends HTMLElement>(part: string): Part | null => root.querySelector<Part>(`.xpui-drawer__${part}`);
  const opener = find("opener");
  const panel = find<HTMLDialogElement>("window")!;
  const grip = find("grip")!;
  const head = find("head")!;
  const title = find("title")!;
  const body = find("body")!;
  const form = panel.querySelector("form")!;
  const main = find<HTMLButtonElement>("main");
  const said = find("said")!;
  const view = root.ownerDocument.defaultView!;

  const modal = createModal({ root, opener, panel, signal }, { isOpen: () => isOpen, close, opened: show, outside: options.outside, events: [SEND, TOGGLE] });
  let isOpen = modal.where === "place";
  let out = isOpen ? 0 : 1; // 0: all the way in. 1: gone
  let pull: Pull | undefined;
  let shown: AbortController | undefined;

  const closers = [...panel.querySelectorAll<HTMLElement>("[data-xpui-close]")];
  const named: readonly (readonly [HTMLElement | null, string])[] = [
    ...[opener, ...closers].flatMap((on) => [[on, "command"], [on, "commandfor"]] as const),
    [panel, "id"], [panel, "aria-labelledby"], [title, "id"], [body, "tabindex"], [body, "role"], [body, "aria-labelledby"],
  ];
  const written = named.map(([on, name]) => [on, name, on?.getAttribute(name) ?? null] as const);

  function hold(): void {
    panel.toggleAttribute("data-xpui-held", pull !== undefined);
    panel.toggleAttribute("data-xpui-will", pull !== undefined && out > FAR);
  }

  /** Over the main button, and read out. Without words it goes. */
  function complain(words = ""): void {
    panel.toggleAttribute("data-xpui-wrong", words !== "");
    const reason = find("wrong")?.querySelector("span");
    if (words && reason) reason.textContent = words;
    said.textContent = words;
  }

  function place(value: number): void {
    out = value;
    panel.style.setProperty("--xpui-drawer-out", String(value));
  }

  /** Where it is going. `createSprings` starts from rest; this one takes over the speed of the hand. */
  let run: { state: SpringState; readonly to: number } | undefined;
  function send(to: number, speed = run?.state.velocity ?? 0): void {
    if (motion.reduced) return land(to);
    const asked = millisecondsOf(view.getComputedStyle(root).getPropertyValue("--xpui-time-micro")) || times.micro;
    const pace = times.micro / asked; // 2 where a page has halved its times
    const at = springMotion(springs.turn, { from: out, to, velocity: speed / pace });
    const mine = (run = { state: at(0), to });
    let seconds = 0;
    everyFrame((step) => {
      if (run !== mine) return false;
      seconds += step * pace;
      mine.state = at(seconds);
      if (mine.state.done || (to === 1 && mine.state.value > GONE)) land(to);
      else place(mine.state.value);
      return run === mine;
    }, signal);
  }
  function land(to: number): void {
    run = undefined;
    panel.removeAttribute("data-xpui-pulled");
    place(to);
    if (to === 1 && !isOpen) end();
  }
  motion.onChange((reduced) => void (reduced && run && land(run.to)));

  const tell = (why?: Closed): void => void root.dispatchEvent(new CustomEvent(TOGGLE, { bubbles: true, detail: { open: isOpen, reason: why } }));

  function opened(): void {
    isOpen = true;
    shown = new AbortController();
    const sizes = new view.ResizeObserver(() => reach(body, title.id));
    sizes.observe(body);
    for (const part of body.children) sizes.observe(part);
    shown.signal.addEventListener("abort", () => sizes.disconnect());
    if (modal.where === "over") fitRoom(panel, "drawer", shown.signal);
    reach(body, title.id);
  }

  /** Of a group of radio buttons it is the chosen one, where the Tab key would stop too. */
  function firstField(): HTMLElement | undefined {
    const fields = [...body.querySelectorAll<HTMLInputElement>("input:enabled, select:enabled, textarea:enabled")].filter(({ type }) => type !== "hidden");
    const [first] = fields;
    return first?.type === "radio" ? (fields.find(({ name, checked }) => checked && name === first.name) ?? first) : first;
  }

  /** Over the page. The focus starts in the first field, or where the page has put `autofocus`, or else on "Close". */
  function show(): void {
    button?.reset();
    complain();
    const first = panel.querySelector("[autofocus]") ? undefined : firstField();
    first?.toggleAttribute("autofocus", true);
    const wasOpen = modal.show();
    first?.removeAttribute("autofocus");
    if (wasOpen === "refused") return; // hidden: it is shut again and locked nothing, so it is not open and tells nothing
    opened();
    if (wasOpen) land(0);
    else send(0);
    tell();
  }
  function unfold(): void {
    button?.reset();
    complain();
    modal.unfold();
    opened();
    send(0);
    tell();
  }

  function close(why: Closed, speed?: number): void {
    if (!isOpen || signal.aborted) return;
    isOpen = false;
    pull = undefined;
    hold();
    shown?.abort();
    modal.leave();
    send(1, speed);
    tell(why);
  }
  function end(): void {
    modal.end();
    button?.reset();
  }

  /** The stylesheet knows the edge, also as the window gets narrow and on a page that is written from the right. */
  function wayOut(): Way {
    const asked = view.getComputedStyle(panel);
    const x = parseFloat(asked.getPropertyValue("--xpui-drawer-x")) || 0;
    return x === 0 ? { axis: "clientY", sign: 1 } : { axis: "clientX", sign: x };
  }

  function grab(event: PointerEvent): void {
    const onGrip = grip.contains(event.target as Node);
    if (!isOpen || pull || !event.isPrimary || event.button !== 0) return;
    if (!onGrip && (event.target as Element).closest("button, a, input, select, textarea, label")) return;
    const way = wayOut();
    const box = panel.getBoundingClientRect();
    const isAcross = way.axis === "clientX";
    const size = (isAcross ? panel.offsetWidth : panel.offsetHeight) + BEYOND;
    const scale = panel.offsetWidth / box.width || 1;
    const at = event[way.axis] * way.sign * scale;
    run = undefined; // caught on its way in
    const lift = parseFloat(view.getComputedStyle(panel).getPropertyValue("--xpui-drawer-lift"));
    if (lift && !panel.hasAttribute("data-xpui-pulled")) {
      // Keep the actual offset when the hand catches the short entrance.
      panel.setAttribute("data-xpui-pulled", "");
      place(out * lift / size);
    }
    pull = { pointer: event.pointerId, scale, origin: at - out * size, way, size, onGrip, last: at, since: event.timeStamp, speed: 0, moved: 0 };
    panel.setPointerCapture(event.pointerId);
    hold();
  }
  for (const part of [grip, head]) part.addEventListener("pointerdown", grab, { signal });

  panel.addEventListener("pointermove", (event) => {
    if (!pull || event.pointerId !== pull.pointer) return;
    const at = event[pull.way.axis] * pull.way.sign * pull.scale;
    const passed = Math.max(1, event.timeStamp - pull.since);
    pull.speed = pull.speed * 0.6 + ((at - pull.last) / passed) * 0.4;
    pull.moved += Math.abs(at - pull.last);
    pull.last = at;
    pull.since = event.timeStamp;
    const share = (at - pull.origin) / pull.size;
    place(share < 0 ? -(1 - Math.exp(share * 5)) * GIVES : Math.min(1, share));
    hold();
  }, { signal });

  for (const type of ["pointerup", "pointercancel"] as const) {
    panel.addEventListener(type, (event) => {
      if (!pull || event.pointerId !== pull.pointer) return;
      const { onGrip, moved, size, since } = pull;
      const speed = event.timeStamp - since > RESTED_MS ? 0 : pull.speed;
      const isFlick = speed > FLICK.speed && out > FLICK.from;
      pull = undefined;
      hold();
      if (type === "pointerup" && moved < TAP && onGrip) close("close");
      else if (type === "pointerup" && (isFlick || (out > FAR && speed > BACK))) close("pull", (speed * 1000) / size);
      else send(0, type === "pointerup" ? (speed * 1000) / size : 0);
    }, { signal });
  }

  opener?.addEventListener("click", () => void (isOpen || show()), { signal });
  panel.addEventListener("click", (event) => void (isCloser(event, panel) && close("close")), { signal });
  const isBusy = (): boolean => main?.getAttribute("aria-busy") === "true";
  form.addEventListener("submit", (event) => {
    if (event.target !== form) return; // of a dialog inside it
    event.preventDefault();
    complain();
    if (!isOpen || isBusy()) return; // Enter in a field, while it is being done
    const isFree = root.dispatchEvent(new CustomEvent(SEND, { bubbles: true, cancelable: true, detail: { form } }));
    if (isFree && !isBusy()) close("send");
  }, { signal });

  mountButtons(root, signal);
  mountSegmentedSwitches(root, signal);
  const button = main ? mountButton(main) : undefined;
  for (const [on, name] of named) if (name.startsWith("command")) on?.removeAttribute(name); // for a page without this script
  ownId(panel);
  panel.setAttribute("aria-labelledby", ownId(title));
  place(out);
  if (isOpen) opened();
  else if (panel.open) show();

  signal.addEventListener("abort", () => {
    shown?.abort();
    isOpen = false;
    complain();
    find("wrong")?.querySelector("span")?.replaceChildren();
    for (const name of ["held", "will", "pulled"]) panel.removeAttribute(`data-xpui-${name}`);
    for (const name of ["out", "above", "room"]) panel.style.removeProperty(`--xpui-drawer-${name}`);
    body.removeAttribute("data-xpui-scrolls");
    for (const [on, name, value] of written) {
      if (value === null) on?.removeAttribute(name);
      else on?.setAttribute(name, value);
    }
  });

  return {
    get isOpen() {
      return isOpen;
    },
    /** As a press on its button does. One that stands open on the page comes back into its place, and leaves the focus where it is. */
    open(): void {
      if (isOpen || signal.aborted || !panel.isConnected) return;
      if (root.getAttribute("data-xpui-stands") === "true") unfold();
      else if (root.checkVisibility()) show(); // hidden, it would be a modal nobody sees
    },
    close: (): void => close("call"),
    /** Its main button, with all a button can say: `setWorking()`, `done()`, `fail()`. */
    button,
    /** The work went wrong: its main button says "Try again", and what went wrong stands over it and is read out. */
    fail(words?: string): void {
      if (!isOpen || signal.aborted) return;
      button?.fail();
      complain(words);
    },
  };
});
