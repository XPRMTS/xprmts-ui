import assert from "node:assert/strict";
import { asRoot } from "./page.ts";
import { fakePage } from "./panels.ts";
import { attributes, normalizeValues } from "../../src/core/index.ts";
import { rootAttributes } from "../../src/core/root.ts";
import { CHANGE, mount } from "../../src/pieces/money-input/money-input.ts";
import { piece } from "../../src/pieces/money-input/piece.ts";

export function openMoneyInput(comma = false, currency = "usd") {
  const page = fakePage();
  const values = normalizeValues(piece, { comma, currency });
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values).toString());
  assert.ok(root);
  page.body.append(root);
  const control = root.querySelector(".xpui-form-field__control")!;
  const validity = { valid: true, customError: false, valueMissing: false };
  const input = Object.assign(control, {
    defaultValue: "", validity, selectionStart: 0, selectionEnd: 0, validationMessage: "",
    setCustomValidity(message: string) {
      this.validationMessage = message;
      validity.valid = !message;
      validity.customError = Boolean(message);
    },
    setSelectionRange(start: number, end: number) {
      this.selectionStart = start;
      this.selectionEnd = end;
    },
  });
  const element = asRoot(root);
  const copy = mount(element);
  const hidden = root.querySelector('input[type="hidden"]')!;
  const heard: (string | null)[] = [];
  element.addEventListener(CHANGE, (event) => heard.push((event as CustomEvent<{ value: string | null }>).detail.value));

  // A browser does the edit between beforeinput and input unless the field took the key.
  function key(data: string) {
    const back = data === "Backspace";
    const detail = { inputType: back ? "deleteContentBackward" : "insertText", data: back ? null : data };
    if (!input.dispatchEvent(Object.assign(new Event("beforeinput", { cancelable: true }), detail))) return;
    const { value, selectionStart, selectionEnd } = input;
    const from = back && selectionStart === selectionEnd ? Math.max(0, selectionStart - 1) : selectionStart;
    input.value = value.slice(0, from) + (detail.data ?? "") + value.slice(selectionEnd);
    const at = from + (detail.data?.length ?? 0);
    input.setSelectionRange(at, at);
    input.dispatchEvent(Object.assign(new Event("input", { bubbles: true }), detail));
  }
  const paste = (text: string) => {
    const event = Object.assign(new Event("paste", { cancelable: true }), { clipboardData: { getData: () => text } });
    input.dispatchEvent(event);
    assert.ok(event.defaultPrevented);
  };
  const state = () => [input.value, input.selectionStart, input.selectionEnd, hidden.value];
  const leave = () => input.dispatchEvent(new Event("blur"));
  const says = () => root.querySelector(".xpui-form-field__says")!.textContent;
  return { page, copy, root, input, hidden, key, paste, state, heard, leave, says };
}
