import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings, millisecondsOf } from "../../behaviours/springs.ts";
import { springMotion } from "../../core/spring.ts";
import { animateSpring, createMount, everyFrame } from "../../core/runtime/index.ts";
import { springs, times } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { EYE, INSIDE, UNDER, awayAt, foldAt, linesPath, sheetPath, stampPath, twoFills, type Sheet, type Written } from "./fold.ts";

export const defaults = {};
export const SEND = "xpui-contact-form-section-send";
export const LEAVE = "xpui-contact-form-section-leave";

export interface Letter {
  readonly name: string;
  readonly email: string;
  readonly subject: string;
  readonly message: string;
}

type Field = HTMLInputElement | HTMLTextAreaElement;
type State = "" | "sending" | "sent" | "failed";

/** How far the turned-up edge rises towards a pointer, and how much more while it is held. */
const LIFT = 7;
/** Takes no room, and stands behind the last letter: so there is always one after the caret. */
const END = String.fromCharCode(0x200b);
const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const mount = createMount(defaults, ({ root, signal, motion }) => {
  const part = (name: string, from: ParentNode = root) => from.querySelector<HTMLElement>(`.xpui-contact-form-section__${name}`)!;
  const view = root.ownerDocument.defaultView!;
  const form = root.querySelector("form")!;
  const field = <Of extends Field>(name: string) => form.querySelector<Of>(`[name="${name}"]`)!;
  const [subject, message] = [field<HTMLTextAreaElement>("subject"), field<HTMLTextAreaElement>("message")];
  const [email, name] = [field<HTMLInputElement>("email"), field<HTMLInputElement>("name")];
  const fields: readonly Field[] = [subject, message, email, name];
  const send = part("send");
  const thirds = [...root.querySelectorAll<HTMLElement>(".xpui-contact-form-section__third")];
  const [whom, light] = [part("sheet"), part("light")];
  const [post, receipt, another, stamp] = [part("post"), part("receipt"), part("another"), part("stamp")];
  const isField = (target: EventTarget | null): target is Field => fields.includes(target as Field);

  let sheet: Sheet = { width: 0, third: 0, lean: 0, radius: 0 };
  let hem = 0;
  /** The stamp's own size, and the room from its right edge to the sheet's, which its box takes in too: it comes in from there. */
  let mark = { wide: 0, high: 0, by: 0 };
  /** Measured, not read while it moves: where "Sending" begins in the stamp, where its words lie, how tall "Write another" is. */
  let print = { covered: 0, from: 0, to: 0, words: [] as { one: HTMLElement; left: number; wide: number }[], another: 0 };
  /** The stamp's value last drawn; NaN after a measure, so the next draw is whole. */
  let drawn = Number.NaN;

  let ratio = 1;
  let state: State = "";
  let attempt = 0;
  let stopping: AbortController | undefined;
  const whole = (px: number): number => Math.round(px * ratio) / ratio;

  /* ---- what is drawn ---- */

  /** Where the lit line is drawn, on the sheet and, while it folds, on its thirds, each with how far down the sheet it begins. */
  const copies = new Map<HTMLElement, number>([[light, 0]]);
  const moves = createSprings({ root, motion, signal }, { x: 0, lift: 0, side: 0.5, stamp: 0 }, ({ x, lift, side, stamp: come }) => {
    written.at(-1)!.x = x;
    drawLines();
    const { width, third } = sheet;
    // paper and turned-up edge are one fill, and the third's one outline cuts both: no line of the paper can show beside it
    const top = (share: number): number => whole(third - hem) - lift * LIFT * (0.4 + 1.2 * share);
    thirds[2]!.style.setProperty("background-image", twoFills(width, third, top(1 - side), top(side)));
    // The stamp's box stands still, in the sheet. Its paper comes in blank from the sheet's edge and covers "Sending". Only once
    // all of that word is under it are its own words uncovered, from the left as they are read: never part of one beside the other.
    if (come === drawn) return; // the caret and the turned-up edge move often, the stamp seldom
    drawn = come;
    const edge = whole((1 - come) * (mark.wide + mark.by));
    if (mark.wide) stamp.style.setProperty("clip-path", `path("${stampPath(mark.wide, mark.high, edge)}")`);
    part("sending").style.setProperty("clip-path", `inset(0 ${Math.max(0, mark.wide - edge)}px 0 0)`);
    const { covered, from, to, words } = print;
    // done a little before the paper lies still, so the last letters do not creep in with the spring's tail
    const done = Math.min(1, Math.max(0, (covered - edge) / Math.max(1, covered - 3)));
    const reach = edge >= covered ? from : whole(from + (to - from) * done);
    for (const { one, left, wide } of words) {
      const cut = left + wide - reach;
      if (cut <= 0) one.style.removeProperty("clip-path");
      else one.style.setProperty("clip-path", `inset(0 ${Math.min(cut, wide)}px 0 0)`);
    }
    // out from under the envelope: its box begins on the envelope's lower edge, and that edge is where it is cut
    const under = whole((1 - come) * print.another);
    another.style.setProperty("translate", `0 ${-under}px`);
    if (under) another.style.setProperty("clip-path", `inset(${under}px 0 0)`);
    else another.style.removeProperty("clip-path"); // at rest a focus ring round the button is whole
  });

  function drawLines(): void {
    const lines = written.map(({ y, x, edge }) => ({ y: y === undefined ? y : whole(y), x: whole(x), edge: whole(edge * sheet.width) }));
    for (const [one, top] of copies) {
      const path = linesPath(top ? lines.map((line) => ({ ...line, y: line.y === undefined ? undefined : line.y - top })) : lines);
      part("written", one).style.setProperty("clip-path", `path("${path}")`);
    }
  }

  function drawFold(): void {
    const away = awayAt(at);
    const all = part("thirds").style;
    if (away === 1) all.removeProperty("scale");
    else all.setProperty("scale", away.toFixed(5));
    for (const [i, { path, turn, shade }] of foldAt(at, sheet).entries()) {
      const third = thirds[i]!;
      const { style } = third;
      style.setProperty("clip-path", `path("${path}")`);
      if (turn === 0) style.removeProperty("transform");
      else style.setProperty("transform", `perspective(${(sheet.third * EYE).toFixed(3)}px) rotateX(${turn}deg)`);
      style.setProperty("--xpui-contact-shade", shade.toFixed(3));
      third.setAttribute("data-xpui-side", Math.abs(turn) > 90 ? "back" : "front");
    }
  }

  const topOf = (i: number): number => sheet.third * i - (i === 1 ? UNDER : 0);
  function measure(): void {
    write(subject);
    const style = view.getComputedStyle(form);
    // a page may put it between two pixels, and then its straight edges would be soft
    whom.style.removeProperty("translate");
    const { left, top } = whom.getBoundingClientRect();
    const { paddingTop, paddingLeft } = view.getComputedStyle(light);
    ratio = view.devicePixelRatio || 1;
    sheet = { width: form.offsetWidth, third: whole(form.offsetHeight / 3), lean: whole(parseFloat(paddingLeft) || 0), radius: parseFloat(style.borderTopLeftRadius) || 0 };
    whom.style.setProperty("translate", `${(whole(left) - left).toFixed(4)}px ${(whole(top) - top).toFixed(4)}px`);
    hem = whole(parseFloat(paddingTop) || 0);
    for (const [i, { style: own }] of thirds.entries()) {
      own.setProperty("top", `${topOf(i)}px`);
      own.setProperty("height", `${sheet.third + (i === 1 ? UNDER * 2 : 0)}px`);
    }
    post.style.setProperty("top", `${sheet.third}px`);
    receipt.style.setProperty("height", `${sheet.third}px`);
    light.style.setProperty("height", `${sheet.third * 3 - hem}px`); // below that it is behind the turned-up edge
    light.style.setProperty("clip-path", `path("${sheetPath(sheet)}")`);
    const { width: wide, height: high, paddingRight: by } = view.getComputedStyle(stamp);
    mark = { wide: parseFloat(wide) || 0, high: parseFloat(high) || 0, by: parseFloat(by) || 0 };
    // the envelope ends INSIDE above the foot's crease, and so does the post's first row; the button below it lies on whole pixels
    const edge = sheet.third * 2 - INSIDE;
    post.style.setProperty("grid-template-rows", `${sheet.third - INSIDE}px auto`);
    another.style.removeProperty("padding-top");
    const room = parseFloat(view.getComputedStyle(another).paddingTop) || 0;
    another.style.setProperty("padding-top", `${(whole(edge + room) - edge).toFixed(4)}px`);
    measurePrint();
    const here = line();
    if (here) {
      written = [{ ...here, edge: 1 }];
      moves.set({ x: here.x });
    } else moves.set({});
    drawFold();
  }

  /** The stamp's words and "Write another", once: the springs only write. Again when the time is printed on the stamp. */
  function measurePrint(): void {
    const words = ([...stamp.children] as HTMLElement[]).map((one) => ({ one, left: one.offsetLeft, wide: one.offsetWidth }));
    const from = Math.min(...words.map(({ left }) => left));
    const to = Math.max(...words.map(({ left, wide }) => left + wide));
    print = { covered: mark.wide - part("sending").offsetWidth, from, to, words, another: another.offsetHeight };
    drawn = Number.NaN;
  }

  /* ---- the line one writes on ---- */

  let written: Written[] = [{ y: undefined, x: 0, edge: 1 }];
  let place = "";
  const copyOf = (of: Field): HTMLElement => part("copy", of.parentElement!);
  /** Sets a field's words once more. A subject that needs a third line is set one size smaller. */
  const write = (of: Field): void => {
    const copy = copyOf(of);
    copy.textContent = of.value + END;
    if (of !== subject) return;
    const line = subject.closest(".xpui-contact-form-section__line")!;
    line.removeAttribute("data-xpui-long");
    line.toggleAttribute("data-xpui-long", copy.scrollHeight > copy.clientHeight + 1);
  };
  const copy = (): void => fields.forEach(write);

  /** Where the caret stands in the sheet: the same words are set once more behind the field, and asked. */
  function line(): { y: number; x: number } | undefined {
    const now = fields.find((one) => one === root.ownerDocument.activeElement);
    if (!now || state === "sending" || state === "sent") return undefined;
    const text = copyOf(now).firstChild;
    if (!text) return undefined;
    const i = Math.min(now.value.length, (now.selectionDirection === "backward" ? now.selectionStart : now.selectionEnd) ?? now.value.length);
    const range = root.ownerDocument.createRange();
    range.setStart(text, i);
    range.setEnd(text, i + 1);
    const letter = range.getClientRects()[0] ?? range.getBoundingClientRect();
    const { x, y, height } = pointIn(form, { clientX: view.getComputedStyle(now).direction === "rtl" ? letter.right : letter.left, clientY: letter.bottom });
    const box = pointIn(form, { clientX: now.getBoundingClientRect().right, clientY: now.getBoundingClientRect().bottom });
    return { x: Math.min(x - now.scrollLeft, box.x), y: Math.min(height, box.y, y - now.scrollTop) + 2 };
  }

  /**
   * The light never runs over words. One straight edge goes across the sheet: in front of it the old line is still there, behind
   * it already the new one. Whoever is quicker than that sends the next edge after it.
   */
  function follow(): void {
    const to = line();
    const now = written.at(-1)!;
    if (!to && now.y === undefined) return;
    const field = root.ownerDocument.activeElement as Field;
    const next = to ? `${fields.indexOf(field)} ${field.selectionStart} ${field.selectionEnd} ${field.value.length}` : "";
    // the same letter, only scrolled: the line goes with it
    if (to && now.y !== undefined && (next === place || Math.abs(to.y - now.y) < 1)) {
      now.y = to.y;
      if (next === place) moves.set({ x: to.x });
      else moves.to({ x: to.x }, springs.track, { x: 1 });
    } else if (to || now.y !== undefined) {
      const one: Written = { y: to?.y, x: to?.x ?? now.x, edge: 0 };
      written.push(one);
      const arrived = (): void => void written.splice(0, written.indexOf(one));
      if (motion.reduced) {
        one.edge = 1;
        arrived();
      } else animateSpring(springs.turn, {
        from: 0, to: 1, px: sheet.width, signal,
        onFrame: (edge) => { one.edge = edge; if (written.includes(one)) drawLines(); },
        onRest: () => { if (written.includes(one)) { arrived(); drawLines(); } },
      });
      moves.set({ x: one.x });
    }
    place = next;
  }

  /** One letter sets off up to three events, and one look at the caret is enough for all of them. */
  let isAsked = false;
  function soon(): void {
    if (isAsked) return;
    isAsked = true;
    requestAnimationFrame(() => {
      isAsked = false;
      if (!signal.aborted) follow();
    });
  }

  /* ---- the fold: one value, 0 the open letter, 1 the envelope ---- */

  let at = 0;
  let goal = 0;
  let lead = 0;
  let speed = 0;
  let isMoving = false;

  function fold(to: 0 | 1): void {
    goal = to;
    root.removeAttribute("data-xpui-shut");
    if (motion.reduced) return land();
    if (isMoving) return;
    isMoving = true;
    const long = (millisecondsOf(view.getComputedStyle(root).getPropertyValue("--xpui-time-reveal")) ?? times.reveal) / 1000;
    everyFrame((seconds) => {
      if (!isMoving) return false;
      // a steady hand goes ahead, and the paper follows it
      const step = seconds / long;
      lead += Math.min(step, Math.max(-step, goal - lead));
      ({ value: at, velocity: speed } = springMotion(springs.follow, { from: at, to: lead, velocity: speed })(seconds));
      if (lead === goal && Math.abs(at - goal) < 0.0008) land();
      else drawFold();
      return isMoving;
    }, signal);
  }

  function land(): void {
    at = lead = goal;
    speed = 0;
    isMoving = false;
    drawFold();
    root.toggleAttribute("data-xpui-shut", at === 1);
    if (at === 0) open();
    else if (state === "sent") arrive();
  }
  motion.onChange((reduced) => reduced && (isMoving || at !== goal) && land());

  /**
   * The sheet's words go onto its thirds, as they stand. The real form is underneath, unseen, until the letter lies open again.
   * Each third gets only the lines that lie on it, each where it lies, so nothing of a copy reaches past its own third.
   */
  function dress(): void {
    for (const one of copies.keys()) if (one !== light) copies.delete(one);
    const rows = [...form.children].filter((child) => child !== light) as HTMLElement[];
    // Where a line lies in the sheet's own pixels, also where a page scales or zooms what is around it. The sheet's own size comes
    // from its style, which is exact: offsetWidth is rounded, and a word set in the middle of a line would move by a part of a pixel.
    const seen = form.getBoundingClientRect();
    const { width: ownWidth, height: ownHeight } = view.getComputedStyle(form);
    const across = (parseFloat(ownWidth) || seen.width) / (seen.width || 1);
    const down = (parseFloat(ownHeight) || seen.height) / (seen.height || 1);
    const placeOf = (row: HTMLElement): { left: number; top: number; width: number; height: number } => {
      const box = row.getBoundingClientRect();
      return { left: (box.left - seen.left) * across, top: (box.top - seen.top) * down, width: box.width * across, height: box.height * down };
    };
    // which third a line lies on: where its middle is (one thing to a third), or in its order where nothing is laid out
    const thirdOf = (box: { top: number; height: number }, k: number): number => (sheet.third > 0 && box.height > 0 ? Math.min(2, Math.max(0, Math.floor((box.top + box.height / 2) / sheet.third))) : Math.min(2, k));
    for (const [i, third] of thirds.entries()) {
      const top = topOf(i);
      const high = sheet.third + (i === 1 ? UNDER * 2 : 0);
      const face = root.ownerDocument.createElement("div");
      face.className = form.className;
      for (const [name, value] of Object.entries({ display: "block", top: "0", height: `${high}px` })) face.style.setProperty(name, value);
      const shine = light.cloneNode(true) as HTMLElement;
      shine.removeAttribute("style");
      shine.style.setProperty("height", `${Math.max(0, Math.min(high, sheet.third * 3 - hem - top))}px`); // below that it is behind the turned-up edge
      face.append(shine);
      const pairs: [twin: Field, real: Field][] = [];
      for (const [k, row] of rows.entries()) {
        const box = placeOf(row);
        if (thirdOf(box, k) !== i) continue;
        const twin = row.cloneNode(true) as HTMLElement;
        const place = { position: "absolute", "box-sizing": "border-box", margin: "0", left: `${box.left}px`, top: `${box.top - top}px`, width: `${box.width}px`, height: `${box.height}px` };
        for (const [name, value] of Object.entries(place)) twin.style.setProperty(name, value);
        for (const one of twin.querySelectorAll<Field>("textarea, input")) pairs.push([one, field(one.getAttribute("name")!)]);
        face.append(twin);
      }
      for (const [twin, real] of pairs) twin.value = real.value;
      for (const one of face.querySelectorAll("[id], [name], [for]")) for (const attribute of ["id", "name", "for"]) one.removeAttribute(attribute);
      part("front", third).replaceChildren(face);
      for (const [twin, real] of pairs) [twin.scrollTop, twin.scrollLeft] = [real.scrollTop, real.scrollLeft];
      copies.set(shine, top);
    }
    root.setAttribute("data-xpui-folded", "");
  }

  function open(): void {
    root.removeAttribute("data-xpui-folded");
    for (const one of copies.keys()) if (one !== light) copies.delete(one);
    for (const third of thirds) part("front", third).replaceChildren();
    follow();
  }

  function arrive(): void {
    moves.to({ stamp: 1 }, springs.sheet, { stamp: mark.wide + mark.by });
  }

  /* ---- sending ---- */

  function show(next: State): void {
    state = next;
    if (next) root.setAttribute("data-xpui-state", next);
    else root.removeAttribute("data-xpui-state");
    const away = next === "sending" || next === "sent";
    form.toggleAttribute("inert", away);
    post.toggleAttribute("inert", !away);
    another.toggleAttribute("inert", next !== "sent");
    part("plain", send).setAttribute("aria-hidden", String(next === "failed"));
    part("wrong", send).setAttribute("aria-hidden", String(next !== "failed"));
  }

  function setWrong(of: Field, wrong: boolean): void {
    const row = of.closest(".xpui-contact-form-section__line")!;
    const words = row.querySelector<HTMLElement>(".xpui-contact-form-section__wrong");
    if (!words) return;
    // an address has two ways to be wrong
    const [empty, other] = [words.getAttribute("data-xpui-empty"), words.getAttribute("data-xpui-words")];
    if (wrong && empty && other) words.textContent = of.value.trim() ? other : empty;
    if (row.hasAttribute("data-xpui-wrong") === wrong) return;
    row.toggleAttribute("data-xpui-wrong", wrong);
    if (wrong) {
      of.setAttribute("aria-invalid", "true");
      of.setAttribute("aria-describedby", words.id);
    } else {
      of.removeAttribute("aria-invalid");
      of.removeAttribute("aria-describedby");
    }
  }
  const isWrong = (of: Field): boolean => of !== subject && (of === email ? !ADDRESS.test(of.value.trim()) : !of.value.trim());

  async function sendIt(work: (letter: Letter, stop: AbortSignal) => Promise<void>): Promise<void> {
    if (signal.aborted || state === "sending" || state === "sent") return;
    const letter = { name: name.value.trim(), email: email.value.trim(), subject: subject.value.trim(), message: message.value };
    const id = ++attempt;
    stopping = new AbortController();
    part("from").replaceChildren(letter.name, root.ownerDocument.createElement("br"), letter.email);
    part("to").textContent = letter.subject || letter.message.trim().split("\n")[0]!;
    if (at === 0) dress();
    show("sending");
    receipt.textContent = "Sending your letter";
    receipt.focus({ preventScroll: true });
    follow();
    fold(1);
    try {
      await work(letter, stopping.signal);
    } catch {
      if (id !== attempt) return;
      back("failed");
      return;
    }
    if (id !== attempt) return;
    const now = new Date().toLocaleTimeString(root.closest("[lang]")?.getAttribute("lang") || "en-US", { hour: "numeric", minute: "2-digit" });
    part("time").textContent = now;
    measurePrint(); // the time makes the stamp's words wider: they stay covered as far as they now reach
    moves.set({});
    show("sent");
    receipt.textContent = `Sent at ${now}`;
    if (at === 1) arrive();
  }

  /** The letter opens again, and everything is still in it. */
  function back(next: "" | "failed", to: HTMLElement = send): void {
    attempt++;
    stopping?.abort();
    const hadFocus = post.contains(root.ownerDocument.activeElement);
    show(next);
    if (at > 0) dress();
    moves.to({ stamp: 0 }, springs.turn, { stamp: mark.wide + mark.by });
    if (hadFocus) to.focus({ preventScroll: true });
    fold(0);
  }

  another.addEventListener("click", () => {
    if (state !== "sent") return;
    subject.value = message.value = "";
    copy();
    back("", subject);
  }, { signal });

  form.noValidate = true;
  signal.addEventListener("abort", () => void (form.noValidate = false));
  form.addEventListener("submit", (event) => {
    if (event.defaultPrevented) return;
    if (state === "sending" || state === "sent") return event.preventDefault();
    for (const one of fields) setWrong(one, isWrong(one));
    const first = fields.find(isWrong);
    if (first) {
      event.preventDefault();
      first.focus();
      return;
    }
    const before = attempt;
    root.dispatchEvent(new CustomEvent(SEND, { bubbles: true }));
    if (attempt !== before) event.preventDefault(); // otherwise the browser posts the form
  }, { signal });

  root.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape" && state === "sending") {
      event.preventDefault();
      return back("");
    }
    if (event.key !== "Enter" || !form.contains(event.target as Node)) return;
    if (event.repeat) return void (event.target !== message && event.preventDefault());
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      return form.requestSubmit();
    }
    // Enter goes on to the next line of the letter. Only the turned-up edge sends it
    const next = new Map<EventTarget, HTMLElement>([[subject, message], [email, name], [name, send]]).get(event.target!);
    if (!next) return;
    event.preventDefault();
    next.focus();
  }, { signal });

  form.addEventListener("input", (event) => {
    const { target } = event;
    if (!isField(target)) return;
    if (target === subject && /[\r\n]/.test(target.value)) target.value = target.value.replace(/\s*[\r\n]+\s*/g, " ");
    write(target);
    if (target.closest("[data-xpui-wrong]") && !isWrong(target)) setWrong(target, false);
    if (state === "failed") show("");
    soon();
  }, { signal });
  form.addEventListener("focusin", soon, { signal });
  form.addEventListener("focusout", ({ target }) => {
    if (target === subject) subject.scrollTop = 0; // whoever reads it begins at its beginning
    soon();
  }, { signal });
  for (const one of fields) one.addEventListener("scroll", soon, { signal });
  root.ownerDocument.addEventListener("selectionchange", () => void (isField(root.ownerDocument.activeElement) && soon()), { signal });

  /* ---- the turned-up edge rises on the side where the hand is ---- */
  let isHeld = false;
  const lift = (event: PointerEvent): void => {
    if (event.pointerType === "touch" && event.type === "pointermove") return;
    const { x, width } = pointIn(send, event);
    if (event.type === "pointerdown") isHeld = true;
    moves.to({ side: Math.min(1, Math.max(0, x / width)) }, springs.follow, { side: LIFT });
    moves.to({ lift: isHeld ? 1.8 : 1 }, springs.touch, { lift: LIFT });
  };
  for (const type of ["pointerenter", "pointermove", "pointerdown"] as const) send.addEventListener(type, lift, { signal });
  for (const type of ["pointerup", "pointerleave", "pointercancel"] as const) send.addEventListener(type, (event) => {
    isHeld = false;
    if (type !== "pointerup" || event.pointerType === "touch") moves.to({ lift: 0, side: 0.5 }, springs.settle, { lift: LIFT, side: LIFT });
    else moves.to({ lift: 1 }, springs.settle, { lift: LIFT });
  }, { signal });

  function reset(): void {
    for (const one of fields) setWrong(one, false);
    if (at > 0 || isMoving) return back("");
    attempt++;
    show("");
  }
  mountButtons(another, signal);
  onReset(root, signal, () => [message], () => (copy(), reset(), follow()));
  onReturn(root, signal, () => (copy(), follow()));
  view.addEventListener("pagehide", () => {
    if (state !== "sent" && message.value.trim()) root.dispatchEvent(new CustomEvent(LEAVE, { bubbles: true }));
  }, { signal });
  const size = new view.ResizeObserver(measure);
  size.observe(form);
  size.observe(root.ownerDocument.body); // what stands above it has grown, and the sheet may lie between two pixels now
  root.ownerDocument.fonts?.addEventListener?.("loadingdone", measure, { signal });
  copy();
  show("");
  measure();
  signal.addEventListener("abort", () => {
    attempt++;
    stopping?.abort();
    size.disconnect();
    goal = 0;
    land();
    for (const one of fields) (setWrong(one, false), (copyOf(one).textContent = ""));
    show("");
    receipt.textContent = "";
    for (const one of [whom, ...thirds, light, send, stamp, ...stamp.children, part("sending"), another, post, receipt]) one.removeAttribute("style");
  });
  return { send: sendIt, reset: () => void (!signal.aborted && reset()) };
});
