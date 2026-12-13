import type { Demo } from "../../core/demo.ts";
import type { mount } from "./touch-gestures.ts";

type Gestures = ReturnType<typeof mount>;

export const demo: Demo<Gestures> = {
  answer: { none: "It answers the hand by itself, and the page only hears where it went." },
  /** The next picture comes in, and the first one comes back. */
  async play(gestures, { wait }) {
    gestures.step(1);
    await wait(1400);
    gestures.step(-1);
    await wait(900);
  },
  connect: `// in a <script type="module">, so that it runs after the piece's own script
const gestures = XPUI.touchGestures.mount(document.querySelector(".xpui-touch-gestures"));

gestures.root.addEventListener("xpui-touch-gestures-step", ({ detail }) => {
  showCaption(detail.index); // your own work
});`,
  rest: (gestures) => gestures.reset(),
};
