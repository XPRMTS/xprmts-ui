import { createMount } from "../../core/runtime/index.ts";
import { defaults, mount as mountCopy } from "../copy-button/copy-button.ts";

export { defaults };

export const mount = createMount(defaults, ({ root, options, signal }) => {
  const listing = mountCopy(root, options);
  signal.addEventListener("abort", listing.destroy);
  root.querySelector("button")!.addEventListener("keydown", (event) => {
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
  }, { signal });
  return { copy: listing.copy };
});
