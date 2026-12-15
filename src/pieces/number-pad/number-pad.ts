import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { SEEN_MS } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = {};
export const ENTER = "xpui-number-pad-enter";

export const mount = createMount(defaults, ({ root, signal }) => {
  const input = root.querySelector("input")!;
  const status = root.querySelector<HTMLElement>(".xpui-form-field__help span")!;
  const keys = root.querySelector<HTMLElement>(".xpui-number-pad__keys")!;
  const field = mountFields(root, signal)[0]!;
  mountButtons(keys, signal);
  prepareAnnounce({ root, signal });
  keys.removeAttribute("hidden");
  // A tap on the empty side of a right-aligned amount means "keep typing".
  // Preserve native placement over the digits, drag selections and keyboard edits.
  input.addEventListener("click", (event) => {
    if (event.detail !== 1 || event.shiftKey || input.selectionStart !== 0 || input.selectionEnd !== 0 || !input.value) return;
    const view = input.ownerDocument.defaultView!;
    const style = view.getComputedStyle(input);
    if (style.textAlign !== "right") return;
    const rect = input.getBoundingClientRect();
    const scale = rect.width / input.offsetWidth;
    const digits = input.ownerDocument.createElement("span");
    digits.style.cssText = "position:absolute;visibility:hidden;white-space:pre;pointer-events:none";
    for (const key of ["font-family", "font-size", "font-weight", "font-variant-numeric", "letter-spacing", "font-feature-settings"]) {
      digits.style.setProperty(key, style.getPropertyValue(key));
    }
    digits.textContent = input.value;
    root.append(digits);
    const width = digits.getBoundingClientRect().width;
    digits.remove();
    const start = rect.right - width - scale * (parseFloat(style.paddingRight) + parseFloat(style.borderRightWidth));
    if (event.clientX < start - 4 * scale) input.setSelectionRange(input.value.length, input.value.length);
  }, { signal });
  // A mouse press on a key edits the focused amount without moving focus to the key.
  keys.addEventListener("mousedown", (event) => {
    if (event.button === 0 && input.matches(":focus")) event.preventDefault();
  }, { signal });
  const help = status.textContent;
  const clear = () => { if (status.textContent !== help) status.textContent = help; };
  input.addEventListener("input", clear, { signal });
  onReset(root, signal, () => [input], clear);
  onReturn(root, signal, clear);
  signal.addEventListener("abort", () => { keys.setAttribute("hidden", ""); clear(); });

  const buttons = new Map<string, HTMLButtonElement>();
  for (const button of keys.querySelectorAll("button")) {
    const key = button.getAttribute("data-xpui-key")!;
    buttons.set(key, button);
    let timer: ReturnType<typeof setTimeout>;
    const lift = () => button.removeAttribute("data-xpui-tapped");
    signal.addEventListener("abort", () => { clearTimeout(timer); lift(); });
    button.addEventListener("click", (event) => {
      if (event.defaultPrevented || input.matches(":disabled") || input.readOnly) return;
      if (button.getAttribute("data-xpui-held") !== "true") {
        clearTimeout(timer);
        button.setAttribute("data-xpui-tapped", "");
        timer = setTimeout(lift, SEEN_MS);
      }
      const { value } = input;
      if (key === "Enter") {
        if (!field.check()) return;
        const accepted = root.dispatchEvent(new CustomEvent(ENTER, { bubbles: true, cancelable: true, detail: { value } }));
        if (accepted && !signal.aborted && input.value === value) {
          status.textContent = `Entered ${value}`;
          announce(root, status.textContent);
        }
        return;
      }
      const start = input.selectionStart ?? value.length;
      const end = input.selectionEnd ?? start;
      const remove = key === "Backspace";
      if (!remove && value.length - (end - start) >= input.maxLength) return;
      input.setRangeText(remove ? "" : key, remove && start === end ? Math.max(0, start - 1) : start, end, "end");
      if (input.value === value) return;
      input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      if (!signal.aborted && !input.matches(":focus")) announce(root, input.value ? `Quantity ${input.value}` : "Quantity cleared");
    }, { signal });
  }

  root.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    // Leave custom controls, such as quantity presets, their native keyboard behavior.
    if (event.target !== input && !keys.contains(event.target as Node)) return;
    const button = buttons.get(event.key);
    if (!button && event.key !== " ") return;
    if (!event.repeat && !button && event.target !== input) return; // Space presses the focused button.
    event.preventDefault();
    if (button) event.stopPropagation(); // Enter must not also light the focused digit.
    if (!event.repeat) button?.click();
  }, { signal, capture: true });
  return {};
});
