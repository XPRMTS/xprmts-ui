import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createMount } from "../../core/runtime/index.ts";
import { moneyLine } from "./markup.ts";

export const defaults = {};
export const CHANGE = "xpui-money-input-change";
const unreadable = (decimals: number) => (decimals ? "Can't read it, try 1234.50." : "Can't read it, try 1234.");

const TOO_MANY = "Use at most 2 decimal places.";
const unsure = (point: string) => `Use a ${point === "," ? "comma" : "point"} for cents, like 12${point}50.`;
type Read = string | { readonly says: string } | undefined;

/** Groups of three behind one or two first digits, with the same sign between them: "1,234" and "1,234,567", also "1 234". */
const GROUPED = /^(?:\d{1,9}|\d{1,3}([., ])\d{3}(?:\1\d{3})*)$/;

/**
 * What an amount says, from what someone pasted or the page set. Only the setting's own sign (`point`) starts cents. The other
 * sign groups, and only between groups of three. Both signs together leave one meaning, so "1.234,56" and "1,234.56" read the
 * same in either setting. A sign with two meanings, such as "12,50" where the comma only groups, is not guessed at: the
 * answer says so and the field stays as it was. Three digits behind the setting's own mark are too many decimals, never a
 * group, so no whole digit moves.
 */
function readAmount(text: string, decimals = 2, point = "."): Read {
  if (text.length > 64) return;
  const body = text.trim().replace(/^\p{Sc}[ \u00a0\u202f]*/u, "").replace(/[\u00a0\u202f]/g, " ");
  if (!/^[\d., ]*$/.test(body)) return;
  const signs = body.match(/[.,]/g) ?? [];
  const kinds = new Set(signs);
  const join = (whole: string, cents = ""): string | undefined => {
    if (!GROUPED.test(whole) && !(whole === "" && cents)) return;
    const units = whole.replace(/\D/g, "");
    return units.length > 9 || (!units && !cents) ? undefined : `${units || "0"}.${cents}`;
  };
  if (!decimals) return kinds.size > 1 ? undefined : join(body);
  const last = signs.at(-1);
  if (last === undefined) return join(body);
  const at = body.lastIndexOf(last);
  const [whole, tail] = [body.slice(0, at), body.slice(at + 1)];
  if (kinds.size === 2) {
    if (/^\d{0,2}$/.test(tail) && !whole.includes(last)) return join(whole, tail);
    return /^\d{3,}$/.test(tail) && last === point ? { says: TOO_MANY } : undefined;
  }
  if (last === point) {
    if (signs.length > 1) return { says: unsure(point) };
    return /^\d{0,2}$/.test(tail) ? join(whole, tail) : /^\d+$/.test(tail) ? { says: TOO_MANY } : undefined;
  }
  // only the group sign: groups of three are what they say, one or two digits behind it could be cents
  if (GROUPED.test(body)) return join(body);
  return signs.length === 1 && /^\d{1,2}$/.test(tail) && GROUPED.test(whole.replace(/^$/, "0")) ? { says: unsure(point) } : undefined;
}

/** What the page sets, a form's own value or an autofill may be written the way the form sends it, with a point, in either setting. */
function readSet(text: string, decimals: number, point: string): Read {
  const plain = decimals ? /^\d{1,9}(?:\.\d{0,2})?$/ : /^\d{1,9}$/;
  return plain.test(text) ? (text.includes(".") ? text : text + ".") : readAmount(text, decimals, point);
}

type Edit = { text: string; at: number };
type Range = readonly [number, number];
function edit(raw: string, [start, end]: Range, type: string, data: string, decimals: number, point: string): Edit | string {
  const dot = raw.indexOf(".");
  const all = start === 0 && end === raw.length;
  if (type.startsWith("delete")) {
    data = "";
    if (start === end) {
      if (type.endsWith("Backward")) start = Math.max(0, start - 1);
      else end++;
    }
    if (start === dot && end === dot + 1 && raw !== ".") return { text: raw, at: type.endsWith("Backward") ? start : end };
  } else if (all && (type === "paste" || data.length > 1)) {
    const text = readAmount(data, decimals, point);
    if (typeof text === "object") return text.says;
    return text ? { text, at: text.endsWith(".") ? text.length - 1 : text.length } : unreadable(decimals);
  } else if (/^[.,]$/.test(data) && !decimals) {
    return { text: raw, at: start };
  } else if (data === point && raw && !all) {
    return { text: raw, at: dot + 1 };
  } else if (!/^\d+$|^[.,]$/.test(data)) return unreadable(decimals);

  // Clearing a selection across the point never turns the remaining cents into whole units.
  const keep = !all && start <= dot && dot < end;
  const next = raw.slice(0, start) + data.replace(",", ".") + (keep ? "." : "") + raw.slice(end);
  if (!next || (next === "." && !data)) return { text: "", at: 0 };
  if (/^\d{10}/.test(next)) return "Use up to 9 whole digits.";
  if (/\.\d{3}/.test(next)) return "Use at most 2 decimal places.";
  return { text: next.includes(".") ? next : next + ".", at: start + data.length };
}

export const mount = createMount(defaults, ({ root, signal }) => {
  const line = moneyLine(root, signal);
  const { decimals, point } = line;
  const UNREADABLE = unreadable(decimals);
  const { input } = line;
  let last = "";
  let pending: Edit | string | undefined;
  let range: Range = [0, 0];

  function set(value: string): void {
    if (signal.aborted) return;
    pending = undefined;
    const text = value ? readSet(value, decimals, point) : "";
    if (text === undefined) return line.refuse(UNREADABLE);
    if (typeof text === "object") return line.refuse(text.says);
    line.show(text, text.endsWith(".") ? text.length - 1 : text.length);
    last = line.value();
  }
  set(input.value);
  const reset = () => set(input.defaultValue);
  onReset(root, signal, () => [input], reset);
  onReturn(root, signal, () => {
    if (input.value !== line.displayed()) set(input.value);
  });

  // Keep native selection, cut and typing. Take the offsets before the browser edits a group.
  input.addEventListener("beforeinput", (event) => {
    const { inputType: type, data, isComposing } = event as InputEvent;
    pending = undefined;
    if (isComposing || !(type?.startsWith("delete") || (type === "insertText" && data))) return;
    range = line.selection();
    if (type.startsWith("delete") && range[0] === range[1] && input.selectionStart !== input.selectionEnd) {
      event.preventDefault();
      return line.select(range[0]);
    }
    const raw = line.raw();
    // The sign that is not the setting's decimal mark, and a space, only group: typing one changes nothing. Yen has no
    // decimal mark at all: edit() leaves both signs out.
    if (decimals && type === "insertText" && data && ((data !== point && /^[.,]$/.test(data)) || /^[ \u00a0\u202f]$/.test(data))) {
      if (event.cancelable) event.preventDefault();
      else pending = { text: raw, at: range[0] };
      return;
    }
    const next = edit(raw, range, type, data ?? "", decimals, point);
    if (event.cancelable && (typeof next === "string" || next.text === raw)) {
      event.preventDefault();
      if (typeof next === "string") line.refuse(next);
      else line.show(next.text, next.at);
    } else pending = next;
  }, { signal });

  input.addEventListener("paste", (event) => {
    if (input.readOnly || input.disabled || !event.clipboardData) return;
    event.preventDefault();
    const data = event.clipboardData.getData("text/plain");
    const selected = line.selection();
    const all = selected[0] === 0 && selected[1] === line.raw().length;
    if (data.length > 64 || (!all && !/^\d+$/.test(data))) return line.refuse(UNREADABLE);
    const next = edit(line.raw(), selected, "paste", data, decimals, point);
    if (typeof next === "string") return line.refuse(next);
    pending = next;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, { signal });

  function apply(): void {
    const next = pending;
    pending = undefined;
    if (typeof next === "string") {
      input.value = line.displayed();
      line.select(...range);
      return line.refuse(next);
    }
    if (next) return line.show(next.text, next.at);
    // Replacement, autofill or an input method without a beforeinput event.
    if (input.value === line.displayed()) return;
    const text = input.value ? readSet(input.value, decimals, point) : "";
    if (typeof text === "object") {
      input.value = line.displayed();
      return line.refuse(text.says);
    }
    if (text !== undefined) return line.show(text, text.endsWith(".") ? text.length - 1 : text.length);
    input.value = line.displayed();
    line.refuse(UNREADABLE);
  }
  input.addEventListener("input", (event) => {
    if (!(event as InputEvent).isComposing) apply();
  }, { signal });
  input.addEventListener("compositionstart", () => {
    range = line.selection();
  }, { signal });
  input.addEventListener("compositionend", ({ data }) => {
    if (input.value === line.displayed()) return;
    pending = data ? edit(line.raw(), range, "insertText", data, decimals, point) : undefined;
    apply();
  }, { signal });

  function commit(): void {
    if (input.validity.customError || last === line.value()) return;
    last = line.value();
    root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { value: last || null } }));
  }
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) commit();
  }, { signal });
  input.addEventListener("change", commit, { signal });
  input.addEventListener("blur", commit, { signal });
  return { value: line.value, set, reset };
});
