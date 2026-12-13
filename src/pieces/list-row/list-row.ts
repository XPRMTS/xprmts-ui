import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";
import type { Status } from "../status-light/status-light.ts";
import { createRange } from "./range.ts";

export const defaults = {
  /** Said after several rows were chosen at once. */
  chosen: "{on} of {all} chosen",
};

export const stateWords: Readonly<Record<Status, string>> = { online: "Online", busy: "Busy", away: "Away", offline: "Offline" };

/** On the list, once someone has marked a row as read: `detail.row` is which one, from 0. */
export const READ = "xpui-list-row-read";

/** Links and buttons, and the browser's own. The script marks a row as read, and chooses several at once. */
export const mount = createMount(defaults, ({ root, options, signal }) => {
  mountButtons(root, signal);
  createRange({ root, signal }, options.chosen);

  /** Takes the point and the button away, by its number from 0. */
  function read(row: number): void {
    const at = root.querySelectorAll<HTMLElement>(".xpui-list-row__row")[row];
    if (!at || at.hasAttribute("data-xpui-read")) return;
    const button = at.querySelector<HTMLElement>(".xpui-list-row__read");
    if (button?.matches(":focus")) {
      // the button goes, and the focus stays in its row, also in one that is only text
      const main = at.querySelector<HTMLElement>(".xpui-list-row__main");
      if (main && !main.matches("a, button")) main.tabIndex = -1;
      main?.focus();
    }
    at.setAttribute("data-xpui-read", "");
    at.querySelector(".xpui-list-row__said")?.remove();
    root.dispatchEvent(new CustomEvent(READ, { bubbles: true, detail: { row } }));
  }
  root.addEventListener(
    "click",
    ({ target }) => {
      const row = (target as Element).closest(".xpui-list-row__read")?.closest(".xpui-list-row__row");
      if (row) read([...root.querySelectorAll(".xpui-list-row__row")].indexOf(row));
    },
    { signal },
  );
  // Enter that is still held down would press the row that has the focus now
  root.addEventListener("keydown", (event) => void (event.repeat && event.key === "Enter" && (event.target as Element).closest("a, button") && event.preventDefault()), { signal });

  /** Someone's state has changed: `row` counts from 0, `word` is for a page in another language. The light hears it from its attribute. */
  function state(row: number, next: Status, word = stateWords[next]): void {
    const at = root.querySelectorAll<HTMLElement>(".xpui-list-row__row")[row];
    const light = at?.querySelector(".xpui-list-row__light");
    if (!light || signal.aborted) return;
    if (next === "online") light.removeAttribute("data-xpui-state");
    else light.setAttribute("data-xpui-state", next);
    const said = at!.querySelector(".xpui-list-row__state");
    if (said) said.textContent = `, ${word}`;
  }
  return { read, state };
});
