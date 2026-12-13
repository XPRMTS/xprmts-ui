import type { Demo } from "../../core/demo.ts";
import { times } from "../../tokens/motion.ts";
import type { Status } from "../status-light/status-light.ts";
import type { mount } from "./avatar.ts";

type Avatar = ReturnType<typeof mount>;

const lightOf = ({ root }: Avatar): HTMLElement => root.querySelector<HTMLElement>(".xpui-status-light")!;
const stateOf = (avatar: Avatar): Status => (lightOf(avatar).getAttribute("data-xpui-state") as Status | null) ?? "online";

/** What it said before it played. */
const before = new WeakMap<HTMLElement, Status>();

/** Nobody asked for what it plays, so a screen reader hears nothing of it. */
const hush = (root: HTMLElement): void => root.querySelector(".xpui-status-light__said")?.setAttribute("aria-live", "off");
const speak = (root: HTMLElement): void => void setTimeout(() => root.querySelector(".xpui-status-light__said")?.removeAttribute("aria-live"), times.press); // once its last word is in

export const demo: Demo<Avatar> = {
  answer: { none: "A press shows everyone in it, and it has nothing to ask the page." },
  /** The first one is away for a while, then in a call, then gone, and back. */
  async play(avatar, { wait }) {
    const own = stateOf(avatar);
    before.set(avatar.root, own);
    hush(avatar.root);
    for (const state of ["away", "busy", "offline", "online", own] as const) {
      avatar.set(state);
      await wait(1400);
    }
  },
  connect: `// in a <script type="module">, so that it runs after the avatar's own script
const avatar = XPUI.avatar.mount(document.querySelector(".xpui-avatar")); // the same one, if it is mounted already

avatar.set("busy"); // or "online", "away", "offline". In a stack, avatar.set("busy", 2) is the third person
callEnded().then(() => avatar.set("online")); // your own work`,
  rest(avatar) {
    const own = before.get(avatar.root);
    before.delete(avatar.root);
    if (own) avatar.set(own);
    speak(avatar.root);
  },
};
