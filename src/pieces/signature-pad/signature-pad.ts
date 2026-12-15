import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { ownId, putBack } from "../../behaviours/attributes.ts";
import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createMount } from "../../core/runtime/index.ts";
import { LINE, writeName } from "./hand.ts";
import { ink, SHEET, type Mark } from "./ink.ts";
import { emptyStroke } from "./pen.ts";

export const defaults = {};
export const CHANGE = "xpui-signature-pad-change";
/** A press that stays within this many pixels of the empty sheet wants to type. */
const TAP = 4;

export const mount = createMount(defaults, (context) => {
  const { root, signal } = context;
  const part = <T extends HTMLElement = HTMLElement>(name: string): T => root.querySelector<T>(`.xpui-signature-pad__${name}`)!;
  const input = part<HTMLInputElement>("name"), sent = part<HTMLInputElement>("sent"), undo = part("undo"), clear = part("clear"), slice = part("slice"), label = part("label");
  const says = part("wrong").querySelector("span")!;
  putBack(signal, [[input, "id", "aria-describedby"], [label, "for"], [says, "id"], [sent, "disabled", "value"], [slice, "style"]]);
  label.setAttribute("for", ownId(input));
  input.setAttribute("aria-describedby", ownId(says));
  root.setAttribute("data-xpui-ready", "");
  prepareAnnounce(context);

  /** What the sheet has been through: a stroke, a name as it was before, or a sheet that was cleared. */
  type Past = { stroke: Mark } | { name: string } | { marks: Mark[]; name: string };
  const marks: Mark[] = [], past: Past[] = [], letters = new Map<string, Mark>();
  const sheet = ink(context, part<HTMLCanvasElement>("dry"), part<HTMLCanvasElement>("wet"), marks, { rest: () => look(), size: () => measure(), tip: (x) => { if (tip === Infinity) return; tip = x === Infinity ? x : Math.max(tip, x + 4); caret(); } });
  let name = "", plain = false, size = 0, tip = Infinity, scale = 1, from = 20, carets: number[] = [], writing: { id: number; mark: Mark; nib: ReturnType<typeof sheet.begin>; x: number; y: number; from: PointerEvent; far: boolean; empty: boolean } | undefined, tapped = false;
  const isSigned = (): boolean => marks.length > 0 || (plain && !!name.trim());
  const fileColour = (): string => root.ownerDocument.defaultView!.getComputedStyle(part("file")).color;
  const toSVG = (): string => sheet.svg(fileColour(), plain ? `<text x="${from}" y="${SHEET.height * 0.7 - 10}" font-family="Inter, sans-serif" font-size="24">${name.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</text>` : "");
  /** How many pixels a unit of the sheet is, and where the line begins, in units. */
  function measure(): void {
    const line = part("line").getBoundingClientRect(), box = root.getBoundingClientRect();
    if (!box.width) return;
    scale = box.width / SHEET.width;
    from = (line.left - box.left) / scale;
    caret();
  }

  /** The words on the line come back only when the last of the ink has gone. */
  const look = (): void => void root.toggleAttribute("data-xpui-signed", isSigned() || sheet.isMoving);
  function sync(action?: string): void {
    const signed = isSigned();
    look();
    root.toggleAttribute("data-xpui-plain", plain);
    for (const [button, on] of [[undo, past.length], [clear, signed]] as const) {
      if (!on && button.matches(":focus-visible")) (button === clear ? undo : input).focus({ preventScroll: true });
      button.toggleAttribute("data-xpui-there", !!on);
    }
    input.setCustomValidity(signed ? "" : "Please sign here");
    input.toggleAttribute("required", !signed);
    sent.disabled = !signed;
    if (signed) wrong(false);
    sent.value = signed ? toSVG() : "";
    if (!action) return;
    root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { action, signed, name } }));
  }
  function wrong(on: boolean): void {
    root.toggleAttribute("data-xpui-wrong", on);
    if (on) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    says.textContent = on ? "Please sign here" : says.textContent;
  }

  /** The slice goes with the pen and stands where the next letter goes. Over what is marked it lies down on the line. */
  function caret(): void {
    const at = (i: number | null): number => ((carets[i ?? 0] ?? from) - from) * scale, end = input.selectionEnd, x = at(input.selectionStart), wide = at(end) - x;
    root.toggleAttribute("data-xpui-marked", wide > 0);
    Object.assign(slice.style, { translate: `${Math.round(end === name.length ? Math.min(x, (tip - from) * scale) : x)}px`, width: wide ? `${wide}px` : "", height: wide ? "3px" : "" });
  }
  /** The name by the pen: what stays, stays, what is gone goes back along its way, and the rest is written. */
  function rename(to: string): void {
    measure();
    const unit = 1 / scale, x = from, next = writeName(to, unit, x, SHEET.width - x);
    let same = 0;
    while (same < Math.min(name.length, to.length) && name[same] === to[same]) same++;
    plain = !next && !!to.trim();
    const old = new Map(letters), more: Mark[] = [], was = size;
    size = next?.size ?? 0;
    const grows = (from: number, to: number): Mark["grows"] => was && size && was !== size ? { from, to, x, y: LINE, since: sheet.clock } : undefined;
    for (const mark of old.values()) mark.grows = grows(1, size / was);
    letters.clear();
    for (const { key, s, ends } of next?.strokes ?? []) {
      const had = old.get(key), stays = had ? Math.min(had.head, ends[same] ?? 0) : 0;
      const mark: Mark = { typed: true, s, unit, head: stays, born: had ? had.born.slice(0, stays) : [], grows: grows(was / size, 1) };
      while (mark.born.length < stays) mark.born.push(-1e6);
      if (had) {
        if (had.head > stays) sheet.unwrite([had], Math.max(0, stays - 1)); else sheet.drop(had);
        old.delete(key);
      }
      letters.set(key, mark);
      more.push(mark);
    }
    if (old.size) sheet.unwrite([...old.values()]);
    if (more.length) sheet.write(...more);
    name = to;
    carets = to && next ? next.at : [];
    tip = more.some(({ s, head }) => head < s.x.length) ? Math.min(tip, carets[same] ?? from) : Infinity; // the pen may still be further back
    caret();
  }

  input.addEventListener("input", () => {
    if (!name && marks.length) clean(); // a name in place of what was drawn: Undo brings that back
    past.push({ name });
    rename(input.value);
    sync("name");
  }, { signal });
  for (const event of ["select", "keyup", "focus", "selectionchange"]) input.addEventListener(event, caret, { signal });
  input.addEventListener("invalid", (event) => {
    event.preventDefault();
    wrong(true);
    const first = Array.from(input.form?.elements ?? [input]).find((one) => "validity" in one && !(one as HTMLInputElement).validity.valid);
    if (first === input) input.focus();
  }, { signal });
  input.addEventListener("keydown", (event) => {
    if (event.key === "z" && (event.ctrlKey || event.metaKey) && !event.shiftKey && past.length) { event.preventDefault(); back(); }
  }, { signal });

  root.addEventListener("pointerdown", (event) => {
    if (writing || !event.isPrimary || event.button !== 0 || (event.target as Element).closest("button")) return;
    const at = pointIn(root, event);
    if (!at.width) return;
    if (event.pointerType !== "touch") event.preventDefault(); // the focus stays where it is, and nothing is marked. After a finger WebKit would leave the click out too
    root.setPointerCapture(event.pointerId);
    const mark: Mark = { s: emptyStroke(), unit: SHEET.width / at.width, head: 0, born: [] };
    writing = { id: event.pointerId, mark, nib: sheet.begin(mark), x: event.clientX - at.x, y: event.clientY - at.y, from: event, far: false, empty: marks.every((one) => one.typed || one === mark) };
    go(event);
    if (writing.empty) return; // it may be a tap, and the field's
    writing.nib.start();
    root.setAttribute("data-xpui-writing", "");
  }, { signal });
  function go(event: PointerEvent): void {
    const { nib, x, y } = writing!;
    nib.move(event.clientX - x, event.clientY - y, event.timeStamp, event.pointerType === "pen" && event.pressure ? event.pressure : 0.5);
  }
  root.addEventListener("pointermove", (event) => {
    if (writing?.id !== event.pointerId) return;
    const all = event.getCoalescedEvents?.() ?? [];
    for (const one of all.length ? all : [event]) go(one);
    if (!writing.far && Math.hypot(event.clientX - writing.from.clientX, event.clientY - writing.from.clientY) > TAP) {
      writing.far = true;
      writing.nib.start();
      root.setAttribute("data-xpui-writing", "");
    }
  }, { signal });
  for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const) root.addEventListener(end, (event) => {
    if (writing?.id !== event.pointerId) return;
    const { nib, mark, empty, far } = writing;
    nib.end();
    writing = undefined;
    root.removeAttribute("data-xpui-writing");
    if (empty && !far) { // a tap where nothing is drawn: a name is to be typed
      sheet.drop(mark);
      tapped = end === "pointerup";
      if (tapped && event.pointerType === "mouse") toType();
      return;
    }
    past.push({ stroke: mark });
    sync("stroke");
    if (marks.length === 1) announce(root, "Signature added");
  }, { signal });

  function toType(): void {
    tapped = false;
    input.focus({ preventScroll: true });
    input.setSelectionRange(name.length, name.length);
    caret();
  }
  // Only a click may open a phone's keyboard, so a finger's press waits for that
  root.addEventListener("click", (event) => { if (tapped && !(event.target as Element).closest("button")) toType(); }, { signal });

  /** Takes everything off the sheet and remembers it. */
  function clean(): void {
    past.push({ marks: [...marks], name });
    sheet.unwrite([...marks]);
    letters.clear();
    name = "";
    plain = false;
    size = 0;
    carets = [];
    tip = Infinity;
  }
  function back(): void {
    const last = past.pop();
    if (!last || writing) return;
    if ("stroke" in last) sheet.unwrite([last.stroke]);
    else if ("marks" in last) {
      input.value = last.name;
      rename(last.name);
      const drawn = last.marks.filter((mark) => !mark.typed);
      for (const mark of drawn) mark.born = Array<number>(mark.head).fill(-1e6); // what still stands is dry, and the pen goes on from there
      sheet.write(...drawn);
    } else { input.value = last.name; rename(last.name); }
    sync("undo");
    announce(root, "marks" in last ? "Signature restored" : isSigned() ? ("stroke" in last ? "Last stroke removed" : "Last letter removed") : "Signature removed");
  }
  undo.addEventListener("click", back, { signal });
  clear.addEventListener("click", () => {
    if (writing || !isSigned()) return;
    clean();
    input.value = "";
    caret();
    sync("clear");
    announce(root, "Signature cleared");
  }, { signal });

  function again(): void { sheet.clean(); letters.clear(); past.length = 0; name = ""; rename(input.value); sync(); }
  onReset(root, signal, () => [input], () => { wrong(false); again(); });
  onReturn(root, signal, again);
  signal.addEventListener("abort", () => {
    input.setCustomValidity(""); input.setAttribute("required", ""); wrong(false);
    for (const button of [undo, clear]) button.removeAttribute("data-xpui-there");
    for (const attr of ["ready", "plain", "signed", "writing", "marked"]) root.removeAttribute(`data-xpui-${attr}`);
  });
  sheet.resize();
  measure();
  again();
  return {
    toSVG,
    toPNG: (): string => sheet.picture(fileColour(), (layer) => {
      if (!plain) return;
      layer.font = "450 24px Inter, sans-serif";
      layer.fillText(name, from, SHEET.height * 0.7 - 10);
    }),
    check(): boolean { const signed = isSigned(); wrong(!signed); return signed; },
    /** Writes a name with the pen, as if it was typed. */
    sign(to: string): void { input.value = to; rename(to); sync(); },
  };
});
