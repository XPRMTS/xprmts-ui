import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createMount } from "../../core/runtime/index.ts";
import { keepApart } from "./names.ts";
import { roomFor } from "./room.ts";

export const defaults = {};

/**
 * Every row holds the browser's own radio button, and the look and its change hang on `:checked` alone. This adds what a stylesheet
 * can't: the room for the longest addition, the word for a screen reader, and what is wrong for as long as nothing is chosen.
 */
export const mount = createMount(defaults, ({ root, signal }) => {
  const block = root.querySelector<HTMLElement>(".xpui-radio-group__block")!;
  const list = root.querySelector<HTMLElement>(".xpui-radio-group__rows")!;
  const said = root.querySelector<HTMLElement>(".xpui-radio-group__said")!;
  const inputs = (): HTMLInputElement[] => Array.from(list.querySelectorAll<HTMLInputElement>(".xpui-radio-group__input"));
  const chosen = (): HTMLInputElement | undefined => inputs().find(({ checked }) => checked);

  /** Someone has tried without a choice, or a server has sent it back. It is told for as long as none is chosen. */
  const wasSent = root.getAttribute("aria-invalid") === "true";
  let isRefused = wasSent;
  function tell(): void {
    if (signal.aborted) return;
    if (isRefused && !chosen()) root.setAttribute("aria-invalid", "true");
    else root.removeAttribute("aria-invalid");
  }

  let room: HTMLElement | undefined;
  function drawAgain(): void {
    room?.remove();
    room = roomFor(list);
    block.append(room);
    tell();
  }

  const trouble = root.querySelector<HTMLElement>(".xpui-radio-group__trouble");
  // "input" comes before "change", so whoever hears that finds everything right already
  list.addEventListener("input", () => {
    tell();
    // what a choice adds is no part of its name: it is told once it is chosen
    said.textContent = chosen()?.closest(".xpui-radio-group__row")?.querySelector(".xpui-radio-group__more")?.textContent ?? "";
  }, { signal });
  list.addEventListener("invalid", () => {
    isRefused = true;
    tell();
    said.textContent = trouble?.textContent ?? "";
  }, { signal, capture: true });

  onReset(root, signal, inputs, () => {
    isRefused = wasSent;
    said.textContent = "";
    tell();
  });
  onReturn(root, signal, tell);

  // rows that come, go or say something else are measured again
  const changes = new MutationObserver(drawAgain);
  changes.observe(list, { subtree: true, childList: true, characterData: true, attributeFilter: ["hidden"] });
  signal.addEventListener("abort", () => {
    changes.disconnect();
    room?.remove();
    said.textContent = "";
  });

  drawAgain();
  keepApart(list, inputs, signal, tell);

  return {
    /** For when a script has chosen one itself, which no event tells: what was wrong about a missing choice goes. */
    refresh: tell,
  };
});
