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
      if (!signal.aborted && !input.matches(":focus")) announce(root, input.value ? `Amount ${input.value}` : "Amount cleared");
    }, { signal });
  }

  root.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const button = buttons.get(event.key);
    if (!button && event.key !== " ") return;
    if (!event.repeat && !button && event.target !== input) return; // Space presses the focused button.
    event.preventDefault();
    if (button) event.stopPropagation(); // Enter must not also light the focused digit.
    if (!event.repeat) button?.click();
  }, { signal, capture: true });
  return {};
});
