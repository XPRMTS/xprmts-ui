import { putBack } from "../../behaviours/attributes.ts";
import { mountFields } from "../form-field/inside.ts";

/** Keep the printed line, the browser's selection and the named form input together. */
export function moneyLine(root: HTMLElement, signal: AbortSignal) {
  const input = root.querySelector<HTMLInputElement>(".xpui-form-field__control")!;
  const part = (name: string) => root.querySelector<HTMLElement>(`.xpui-money-input__${name}`)!;
  const whole = part("whole");
  const fraction = part("part");
  const zeros = part("zeros");
  const pointPlace = part("point");
  const pointMark = pointPlace.textContent!;
  // Yen has no cents: nothing printed for them, and the point is never shown. The amount inside still ends with its point.
  const decimals = root.getAttribute("data-xpui-currency") === "jpy" ? 0 : 2;
  const point = decimals ? pointMark : "";
  const locale = pointMark === "," ? "fr-FR" : "en-US";
  const group = new Intl.NumberFormat(locale).formatToParts(1000).find(({ type }) => type === "group")!.value;
  const hidden = root.ownerDocument.createElement("input");
  hidden.setAttribute("type", "hidden");
  for (const name of ["name", "form", "disabled"]) {
    const value = input.getAttribute(name);
    if (value !== null) hidden.setAttribute(name, value);
  }
  putBack(signal, [[input, "name", "pattern"]]);
  input.removeAttribute("name");
  input.removeAttribute("pattern");
  input.after(hidden);

  const field = mountFields(root, signal)[0]!;
  const formats = new Map<number, Intl.NumberFormat>();
  let raw = "";
  let displayed = "";

  // The width includes leading zeros while editing. Nine digits fit exactly in an integer.
  function grouped(digits: string): string {
    if (!digits) return "";
    const size = digits.length;
    if (!formats.has(size)) formats.set(size, new Intl.NumberFormat(locale, { minimumIntegerDigits: size }));
    return formats.get(size)!.format(Number(digits));
  }

  // Positions count digits and the point. A grouping mark has no position of its own.
  const index = (at: number) => displayed.slice(0, at).replaceAll(group, "").length;
  function select(start: number, end = start): void {
    const offset = (at: number) => {
      let i = 0;
      while (at > 0 && i < displayed.length) if (displayed[i++] !== group) at--;
      return i;
    };
    input.setSelectionRange(offset(start), offset(end));
  }
  // With no cents the point is not printed, so a marked range that reaches the last digit also takes the point behind it.
  const selection = (): readonly [number, number] => {
    const [start, end] = [index(input.selectionStart ?? 0), index(input.selectionEnd ?? 0)];
    return [start, !decimals && end > start && end === raw.length - 1 ? raw.length : end];
  };

  function show(text: string, at: number): void {
    const [units = "", cents = ""] = text.split(".");
    raw = text;
    const figures = grouped(units);
    displayed = text ? figures + point + cents : "";
    if (input.value !== displayed) input.value = displayed;
    select(at);
    hidden.value = units || cents ? `${units.replace(/^0+(?=\d)/, "") || "0"}${decimals ? "." + cents.padEnd(2, "0") : ""}` : "";
    input.setCustomValidity(text && !hidden.value ? "Enter an amount." : "");
    field.setWrong();
    whole.textContent = figures;
    fraction.textContent = cents;
    pointPlace.textContent = text && decimals ? point : "";
    zeros.textContent = text && decimals ? "0".repeat(2 - cents.length) : "";
    root.setAttribute("data-xpui-cents", text ? String(cents.length) : "");
    root.toggleAttribute("data-xpui-filled", Boolean(hidden.value));
    mark();
  }

  function mark(): void {
    const beyond = (input.selectionStart ?? 0) > displayed.indexOf(point);
    const after = Boolean(raw && (input.matches(":focus") ? beyond : fraction.textContent));
    if (root.hasAttribute("data-xpui-after") !== after) root.toggleAttribute("data-xpui-after", after);
  }
  input.addEventListener("focus", mark, { signal });
  input.addEventListener("selectionchange", mark, { signal });
  input.addEventListener("blur", mark, { signal });
  root.addEventListener("pointerdown", () => root.setAttribute("data-xpui-pointer", ""), { signal });
  for (const type of ["keydown", "blur"]) input.addEventListener(type, () => root.removeAttribute("data-xpui-pointer"), { signal });

  function refuse(message: string): void {
    input.setCustomValidity(message);
    field.setWrong(message);
  }
  signal.addEventListener("abort", () => {
    if (input.value === displayed) input.value = hidden.value;
    input.setCustomValidity("");
    hidden.remove();
    for (const name of ["cents", "filled", "after", "pointer"]) root.removeAttribute(`data-xpui-${name}`);
    for (const place of [whole, fraction, zeros]) place.textContent = "";
    pointPlace.textContent = pointMark;
  });

  return { decimals, point, input, selection, select, show, refuse, raw: () => raw, value: () => hidden.value, displayed: () => displayed };
}
