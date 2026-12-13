import { attachCaret, type Caret } from "../../behaviours/caret.ts";
import type { Reason } from "../../behaviours/dismiss.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { createModal, fitRoom, isCloser, ownId, reach } from "./modal.ts";

export const defaults = {
  /** A press on the page around it closes it, as "Keep it" does. Off: it has to be answered, and only nods. */
  outside: false,
};

/** Someone has answered. `preventDefault()` keeps it open, and so does `setWorking(true)` in the listener. Detail: `{ value }` */
export const ANSWER = "xpui-dialog-answer";
/** It has opened, or begins to close. Detail: `{ open, reason }` */
export const TOGGLE = "xpui-dialog-toggle";

/** Why it closed: what a layer says, its harmless answer, the other one, or a script. */
export type Closed = Reason | "cancel" | "answer" | "call";

/** "Deleted" is read before the dialog goes. */
const LAST_WORD_MS = 420;
/** A spring takes as long again for its last hundredth, and by then there is nothing left to see. */
const GONE = 0.006;

/**
 * One question and its answers on one surface. A native `<dialog>` that opens over the page, or stands open in a place of its
 * own: then it takes no focus and locks nothing, until it has been closed and is opened by a press.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  /** A dialog that stands inside this one has the same parts, and they are its own. */
  const isOwn = (part: Element): boolean => part.closest(".xpui-dialog") === root;
  const find = <Part extends HTMLElement>(part: string): Part | null => [...root.querySelectorAll<Part>(`.xpui-dialog__${part}`)].find(isOwn) ?? null;
  const opener = find("opener");
  const panel = find<HTMLDialogElement>("window")!;
  const body = find("body")!;
  const field = find<HTMLInputElement>("field");
  const wrong = find("wrong");
  const reason = wrong?.querySelector("span");
  const said = find("said")!;
  const no = find<HTMLButtonElement>("no");
  const yes = find<HTMLButtonElement>("yes")!;
  const form = panel.querySelector("form")!;
  const view = root.ownerDocument.defaultView!;
  const missing = reason?.textContent ?? "";
  const stands = root.getAttribute("data-xpui-stands") === "true";

  const modal = createModal({ root, opener, panel, signal }, { isOpen: () => isOpen, close, opened: show, outside: options.outside, events: [ANSWER, TOGGLE] });
  let isOpen = modal.where === "place";
  let busy = false;
  let refused = false; // the last answer
  let answered = false; // since it opened. News of work before that is not for it
  let before = ""; // what stood in the field when it opened
  let timer: ReturnType<typeof setTimeout> | undefined; // its last word is being read
  let shown: AbortController | undefined;
  let caret: Caret | undefined; // the marker on the field's edge

  const named: readonly (readonly [HTMLElement | null | undefined, string])[] = [
    [opener, "command"], [opener, "commandfor"], [no, "command"], [no, "commandfor"], [panel, "id"], [panel, "role"], [panel, "aria-labelledby"], [panel, "aria-describedby"],
    [body, "tabindex"], [body, "role"], [body, "aria-labelledby"], [form, "novalidate"], [field, "aria-describedby"],
    ...["title", "text", "field", "wrong"].map((part) => [find(part), "id"] as const), [find("label"), "for"],
    ...[no, yes, field].map((part) => [part, "autofocus"] as const),
  ];
  const written = named.map(([on, name]) => [on, name, on?.getAttribute(name) ?? null] as const);

  const movement = createSprings({ root, motion, signal }, isOpen ? { open: 1, veil: 0 } : { open: 0, veil: 0 }, (now) => {
    for (const [name, value] of Object.entries(now)) panel.style.setProperty(`--xpui-dialog-${name}`, String(value));
    const wasMoving = panel.hasAttribute("data-xpui-moving");
    panel.toggleAttribute("data-xpui-moving", now.open !== 1);
    if (wasMoving && now.open === 1) caret?.measure(); // the field had the focus while it was still a little smaller
    if (isOpen || Math.max(now.open, now.veil) > GONE) return;
    if (Math.max(now.open, now.veil) > 0) return movement.set({ open: 0, veil: 0 });
    end();
  });

  const tell = (why?: Closed): void => void root.dispatchEvent(new CustomEvent(TOGGLE, { bubbles: true, detail: { open: isOpen, reason: why } }));
  const isOver = (): boolean => modal.where === "over";

  /** While it can be seen, and is not on its way out. */
  function watch(): void {
    shown = new AbortController();
    const measure = (): void => {
      reach(body, panel.getAttribute("aria-labelledby")!);
    };
    const sizes = new view.ResizeObserver(measure);
    for (const part of [panel, body]) sizes.observe(part);
    view.addEventListener("resize", measure, { signal: shown.signal });
    shown.signal.addEventListener("abort", () => sizes.disconnect());
    if (isOver()) fitRoom(panel, "dialog", shown.signal);
    measure();
  }

  /** As nobody has answered it yet. */
  function freshen(): void {
    clearTimeout(timer);
    timer = undefined;
    answered = false;
    work(false);
    button.reset();
    complain();
    said.textContent = "";
  }

  /** Over the page. What has the focus first does no harm: a field, "Keep it" where something is lost, or else the main answer. */
  function show(): void {
    if (modal.where) end();
    freshen();
    const first = field ?? (root.getAttribute("data-xpui-loses") !== "false" && no ? no : yes);
    for (const part of [no, yes, field]) part?.toggleAttribute("autofocus", part === first);
    if (field || options.outside) panel.removeAttribute("role");
    else panel.setAttribute("role", "alertdialog");
    const was = modal.show();
    if (was === "refused") return;
    if (was) {
      before = field?.getAttribute("value") ?? ""; // what is typed since then stays, and nothing moves
      isOpen = true;
      movement.set({ open: 1, veil: 1 });
    } else {
      before = field?.value ?? "";
      field?.select();
    }
    move();
  }

  /** In its own place, where it stood when the page opened. The focus stays where it is. */
  function unfold(): void {
    if (isOver()) end();
    freshen();
    panel.removeAttribute("role"); // here it is one thing among others
    modal.unfold();
    before = field?.value ?? "";
    move();
  }

  function move(): void {
    isOpen = true;
    watch();
    movement.to({ open: 1, veil: isOver() ? 1 : 0 }, springs.turn);
    tell();
  }

  function close(why: Closed): void {
    if (!isOpen || signal.aborted || (busy && why !== "answer" && why !== "call")) return;
    isOpen = busy = false;
    shown?.abort();
    if (field && why !== "answer") field.value = before;
    clearTimeout(timer);
    timer = undefined;
    modal.leave();
    movement.to({ veil: 0 }, springs.turn);
    movement.to({ open: 0 }, springs.touch);
    tell(why);
  }

  /** There is nothing left of it to see. */
  function end(): void {
    shown?.abort();
    modal.end();
    work(false); // not before: what it says would change as it goes
    button.reset();
  }

  opener?.addEventListener("click", () => void (isOpen || show()), { signal });

  panel.addEventListener("click", (event) => {
    const { target, clientX, clientY } = event;
    if (isCloser(event, panel)) return close("cancel");
    if (target !== panel || !isOpen || !isOver() || busy || options.outside) return;
    const { left, top, right, bottom } = panel.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) panel.setAttribute("data-xpui-nods", "");
  }, { signal });
  panel.addEventListener("animationend", () => panel.removeAttribute("data-xpui-nods"), { signal });

  root.addEventListener("keydown", (event) => {
    // Enter that is held down would go on to press what has the focus next
    if (event.key === "Enter" && event.repeat && !(event.target as Element).matches("textarea")) event.preventDefault();
  }, { signal });

  form.addEventListener("submit", (event) => {
    if (event.target !== form) return; // of a dialog inside this one
    event.preventDefault();
    if (busy || !isOpen) return;
    const value = field?.value.trim();
    if (field?.required && !value) return complain(missing);
    if (field && !field.checkValidity()) return complain(field.validationMessage);
    // the page's own fields: the browser says what is wrong with them
    for (const other of form.elements as unknown as Iterable<HTMLInputElement>) if (other !== field && !other.checkValidity()) return void other.reportValidity();
    refused = false;
    answered = true;
    complain();
    const isFree = root.dispatchEvent(new CustomEvent(ANSWER, { bubbles: true, cancelable: true, detail: { value } }));
    if (isFree && !busy && !refused) close("answer");
  }, { signal });

  /** Over the field, in the line that is kept for it, or else over the answers. Without words it goes. */
  function complain(words = ""): void {
    panel.toggleAttribute("data-xpui-wrong", words !== "");
    if (words && reason) reason.textContent = words;
    if (!field || !wrong) return;
    if (words) {
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", wrong.id);
      said.textContent = words; // the focus may be there already, and then nobody would read it out
      field.focus();
      return;
    }
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
  }
  field?.addEventListener("input", () => {
    complain();
    button.reset(); // "Try again" was about the words before
  }, { signal });

  function work(on: boolean): void {
    busy = on;
    if (no) no.disabled = on;
    if (field) field.readOnly = on;
  }
  const wordsFor = (state: string): string => yes.querySelector(`.xpui-button__${state}`)?.textContent ?? "";

  for (const part of root.querySelectorAll<HTMLElement>(".xpui-button")) if (isOwn(part)) signal.addEventListener("abort", mountButton(part).destroy);
  const button = mountButton(yes);
  for (const [on, name] of named) if (name === "command" || name === "commandfor") on?.removeAttribute(name); // for a page without this script
  form.setAttribute("novalidate", "");
  ownId(panel);
  for (const [name, part] of [["aria-labelledby", find("title")], ["aria-describedby", find("text")]] as const) if (part?.id) panel.setAttribute(name, ownId(part));
  ownId(wrong);
  if (field) {
    ownId(field);
    find("label")?.setAttribute("for", field.id);
    before = field.value;
    caret = attachCaret({ root, motion, signal }, field, { line: "outline" });
  }
  if (!isOpen && panel.open) show();
  else {
    movement.set({});
    if (isOpen) watch();
  }

  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    shown?.abort();
    isOpen = false;
    work(false);
    button.reset();
    complain();
    if (reason) reason.textContent = missing;
    said.textContent = "";
    for (const name of ["moving", "nods", "wrong"]) panel.removeAttribute(`data-xpui-${name}`);
    body.removeAttribute("data-xpui-scrolls");
    for (const name of ["open", "veil", "above", "room"]) panel.style.removeProperty(`--xpui-dialog-${name}`);
    for (const [on, name, value] of written) {
      if (value === null) on?.removeAttribute(name);
      else on?.setAttribute(name, value);
    }
  });

  /** Work often outlives its dialog. What it says then must not reach a copy that was mounted since, nor one that is closed. */
  const whileOpen =
    <Given extends unknown[]>(call: (...given: Given) => void) =>
    (...given: Given): void => void (isOpen && !signal.aborted && call(...given));

  return {
    get isOpen() {
      return isOpen;
    },
    /** As a press on its button does. One that stands open on the page unfolds in its place, and leaves the focus where it is. */
    open(): void {
      if (isOpen || signal.aborted || !panel.isConnected) return;
      if (stands) unfold();
      else if (root.checkVisibility()) show(); // hidden, it would be a modal nobody sees
    },
    /** Also while it works. */
    close: (): void => close("call"),
    /**
     * The answer is under way, or has got further: `share` is how much of it is done, from 0 to 1. Call it in the listener of
     * the answer, before anything that takes time, and it stays open. The other answer is off, and Escape waits.
     */
    setWorking: whileOpen((on: boolean, share?: number): void => {
      if (timer !== undefined || (share !== undefined && !busy && !answered)) return; // that work is over
      if (on && !busy) said.textContent = wordsFor("working");
      work(on);
      button.setWorking(on, share);
    }),
    /** It worked. It says so, and closes by itself. */
    done: whileOpen((): void => {
      if (!busy && !answered) return;
      work(true);
      if (field) before = field.value; // what was answered stays, however it closes now
      button.done();
      clearTimeout(timer);
      timer = setTimeout(close, LAST_WORD_MS, "answer");
    }),
    /** It did not, and it stays open with "Try again". Say what went wrong: it stands over the field, or else over the answers, and is read out. */
    fail: whileOpen((words?: string): void => {
      if (!busy && !answered) return;
      refused = true;
      work(false);
      button.fail();
      said.textContent = words ?? wordsFor("failed");
      complain(words);
    }),
  };
});
