import type { Demo } from "../../core/demo.ts";
import { times } from "../../tokens/motion.ts";
import type { mount, Status } from "./status-light.ts";

type StatusLight = ReturnType<typeof mount>;

const ALL: readonly Status[] = ["online", "busy", "away", "offline"];
const stateOf = ({ root }: StatusLight): Status => (root.getAttribute("data-xpui-state") as Status | null) ?? "online";

/** What it said before it played. */
const before = new WeakMap<HTMLElement, Status>();

/** Nobody asked for what it plays, so a screen reader hears nothing of it. */
const hush = (root: HTMLElement): void => root.querySelector(".xpui-status-light__said")?.setAttribute("aria-live", "off");
const speak = (root: HTMLElement): void => void setTimeout(() => root.querySelector(".xpui-status-light__said")?.removeAttribute("aria-live"), times.press); // once its last word is in

export const demo: Demo<StatusLight> = {
  answer: { none: "It only says how things are: nobody can press it." },
  /** Once through the others, and back. */
  async play(light, { wait }) {
    const own = stateOf(light);
    before.set(light.root, own);
    hush(light.root);
    const at = ALL.indexOf(own);
    for (const state of [...ALL.slice(at + 1), ...ALL.slice(0, at + 1)]) {
      light.set(state);
      await wait(1400);
    }
  },
  connect: `// in a <script type="module">, so that it runs after the light's own script
const light = XPUI.statusLight.mount(document.querySelector(".xpui-status-light")); // the same one, if it is mounted already

light.set("busy"); // or "online", "away", "offline". A screen reader hears it too
callEnded().then(() => light.set("online")); // your own work`,
  rest(light) {
    const own = before.get(light.root);
    before.delete(light.root);
    if (own) light.set(own);
    speak(light.root);
  },
};
