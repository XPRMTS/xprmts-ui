import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createMount } from "../../core/runtime/index.ts";
import { clamp, drawing, type Part } from "./markup.ts";

export const defaults = { minGap: 4 };
export const CHANGE = "xpui-range-slider-change";

/** A finger takes hold once it has gone this far sideways. Further up or down than TAP, it did not tap. */
const SLACK = 3;
const TAP = 15;

interface Range { from: number; to: number }

export const mount = createMount(defaults, (context) => {
  const { root, signal, options } = context;
  const inputs = root.querySelectorAll<HTMLInputElement>('input[type="range"]');
  const fields = { from: inputs[0]!, to: inputs[1]! };
  const gap = Number.isFinite(options.minGap) ? clamp(Math.ceil(options.minGap), 0, 100) : defaults.minGap;
  const look = drawing(context);
  const { face } = look;
  const ends = ["from", "to"] as const;
  const read = (): Range => ({ from: clamp(Number(fields.from.value), 0, 100), to: clamp(Number(fields.to.value), 0, 100) });
  // The scale is the piece's: a page's own wider limits would let a script's value through on the next key.
  const given = { fromMin: fields.from.min, fromMax: fields.from.max, toMin: fields.to.min, toMax: fields.to.max };
  fields.from.min = "0";
  fields.to.max = "100";
  let current = read();
  let drag: { id: number; start: Range; take: ReturnType<typeof look.take>; active: boolean; x: number; y: number } | undefined;
  let sending = false;
  const off = () => ends.some((key) => fields[key].matches(":disabled"));

  // Set both limits before either value. A long move can put the start beyond the old end.
  // Two values closer than the gap, as a server may write them, stay as they are: the limits never cut a value, the next move keeps the gap.
  function write(from: number, to: number, instant = false): void {
    look.paint(from, to, instant);
    current = { from, to };
    const top = String(Math.max(from, to - gap)), bottom = String(Math.min(to, from + gap));
    if (fields.from.max !== top) fields.from.max = top;
    if (fields.to.min !== bottom) fields.to.min = bottom;
    if (fields.from.value !== String(from)) fields.from.value = String(from);
    if (fields.to.value !== String(to)) fields.to.value = String(to);
  }
  function tell(type: "input" | "change", before: Range): void {
    if (current.from === before.from && current.to === before.to) return;
    sending = true;
    for (const key of ends) {
      if (!signal.aborted && before[key] !== current[key]) fields[key].dispatchEvent(new Event(type, { bubbles: true, composed: type === "input" }));
    }
    sending = false;
    if (!signal.aborted && type === "change") root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { ...current } }));
  }
  function move(part: Part, n: number, base: Range, notify = true): void {
    const before = current;
    const span = base.to - base.from;
    const start = clamp(n, 0, 100 - span);
    const from = part === "both" ? start : part === "from" ? clamp(n, 0, base.to - gap) : base.from;
    const to = part === "both" ? start + span : part === "to" ? clamp(n, base.from + gap, 100) : base.to;
    if (before.from === from && before.to === to) return;
    write(from, to);
    if (notify) tell("input", before);
  }
  function follow(): void {
    if (!drag) return;
    if (!drag.active) {
      drag.active = true;
      drag.take.hold();
    }
    move(drag.take.part, drag.take.value(drag.x), drag.start);
  }
  function finish(done: boolean): void {
    if (!drag) return;
    const { id, start, active, take } = drag;
    drag = undefined;
    if (face.hasPointerCapture(id)) face.releasePointerCapture(id);
    if (active) look.release();
    if (!done) {
      const before = current;
      write(start.from, start.to);
      return tell("input", before);
    }
    fields[take.part === "to" ? "to" : "from"].focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    tell("change", start);
  }
  // A script may have set a field since: every move starts from what the fields say.
  function catchUp(): void {
    const now = read();
    if (!drag && (now.from !== current.from || now.to !== current.to)) refresh(now);
  }
  face.addEventListener("pointerdown", (event) => {
    if (drag || event.target === face || !event.isPrimary || event.button !== 0 || event.ctrlKey || off()) return;
    catchUp();
    drag = { id: event.pointerId, start: current, take: look.take(event), active: false, x: event.clientX, y: event.clientY };
    face.setPointerCapture(event.pointerId);
    if (event.pointerType !== "touch") follow(); // a finger may be about to scroll: it counts once it goes sideways, or lifts
  }, { signal });
  face.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
  face.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!event.buttons) return finish(true);
    const across = Math.abs(event.clientX - drag.x);
    if (!drag.active && (across <= SLACK || across <= Math.abs(event.clientY - drag.y))) return;
    drag.x = event.clientX;
    follow();
  }, { signal });
  face.addEventListener("pointerup", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.active && Math.abs(event.clientY - drag.y) > TAP) return finish(false);
    drag.x = event.clientX;
    follow();
    finish(true);
  }, { signal });
  for (const end of ["pointercancel", "lostpointercapture"] as const) {
    face.addEventListener(end, (event) => { if (drag?.id === event.pointerId) finish(false); }, { signal });
  }
  for (const key of ends) {
    const field = fields[key];
    field.addEventListener("input", () => {
      if (!sending) move(key, Number(field.value), read(), false);
    }, { signal });
    field.addEventListener("change", () => {
      if (!sending) root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { ...current } }));
    }, { signal });
  }
  // The pointer takes focus only when it lifts. Escape can arrive on the preceding field.
  root.ownerDocument.addEventListener("keydown", (event) => {
    if (drag && event.key === "Escape" && !event.isComposing) {
      event.preventDefault();
      finish(false);
    }
  }, { signal, capture: true });
  root.addEventListener("keydown", (event) => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey || drag) return;
    if (!event.shiftKey || !/^Arrow(Left|Right|Up|Down)$/.test(event.key) || off()) return;
    event.preventDefault();
    catchUp();
    const rtl = root.ownerDocument.defaultView!.getComputedStyle(root).direction === "rtl";
    const up = event.key === "ArrowUp" || event.key === (rtl ? "ArrowLeft" : "ArrowRight");
    const before = current;
    move("both", before.from + (up ? 1 : -1), before);
    tell("change", before);
  }, { signal });

  function refresh({ from, to }: Range): void {
    finish(false);
    const low = clamp(from, 0, 100);
    write(low, clamp(to, low, 100), true);
  }
  refresh(current);
  root.setAttribute("data-xpui-ready", "");
  onReturn(root, signal, () => refresh(read()));
  onReset(root, signal, () => [...inputs], () => refresh({ from: Number(fields.from.defaultValue), to: Number(fields.to.defaultValue) }));
  signal.addEventListener("abort", () => {
    if (drag && face.hasPointerCapture(drag.id)) face.releasePointerCapture(drag.id);
    root.removeAttribute("data-xpui-ready");
    Object.assign(fields.from, { min: given.fromMin, max: given.fromMax });
    Object.assign(fields.to, { min: given.toMin, max: given.toMax });
  });

  return {
    value(): Range {
      if (!signal.aborted) catchUp();
      return { ...current };
    },
    move(start: number) {
      if (drag || signal.aborted || off() || !Number.isFinite(start)) return;
      catchUp();
      move("both", Math.round(start), current, false);
    },
    /** After a script has changed a field's `value` or `disabled`: it stands there at once. A hand that holds it keeps it, unless a field is now off. */
    refresh() {
      if (signal.aborted || (drag && !off())) return;
      // a field the script has set since the hand took hold keeps the script's value; the other goes back to where the hand took hold
      const now = read(), wrote = current;
      finish(false);
      refresh({ from: now.from !== wrote.from ? now.from : current.from, to: now.to !== wrote.to ? now.to : current.to });
    },
  };
});
