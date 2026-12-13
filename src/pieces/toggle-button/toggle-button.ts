import { putBack } from "../../behaviours/attributes.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {};

export const mount = createMount(defaults, ({ root, signal }) => {
  mountButtons(root, signal);
  putBack(signal, [[root, "disabled"]]);
  root.removeAttribute("disabled");
  for (const button of root.querySelectorAll<HTMLButtonElement>(".xpui-toggle-button__key")) {
    putBack(signal, [[button, "aria-pressed"]]);
    button.addEventListener("keydown", (event) => {
      if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
    }, { signal });
    button.addEventListener("click", (event) => {
      if (event.defaultPrevented || button.matches(":disabled")) return;
      button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
      button.dispatchEvent(new Event("change", { bubbles: true }));
    }, { signal });
  }
  return {};
});
