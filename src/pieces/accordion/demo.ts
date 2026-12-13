import type { Demo } from "../../core/demo.ts";
import type { mount } from "./accordion.ts";

const playing = new WeakSet<HTMLElement>();
export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The answer is already on the page." },
  async play({ root }, { wait }) {
    if (root.querySelector("details[open]")) return;
    playing.add(root);
    root.querySelector("details")!.setAttribute("open", "");
    await wait(2000);
  },
  rest({ root }) {
    if (playing.delete(root)) root.querySelector("details")!.removeAttribute("open");
  },
  connect: { none: "The browser opens each answer on its own." },
};
