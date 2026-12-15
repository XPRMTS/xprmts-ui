import type { Demo } from "../../core/demo.ts";
import type { mount } from "./sound-kit.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It tells the page nothing: a press plays its sound, and the plate lights for as long." },
  play: { none: "It never plays by itself. A sound nobody asked for is the one thing the kit must never make." },
  connect: `// in a <script type="module">, so that it runs after the kit's own script. <html data-xpui-sound> allows its sounds on this page
const sounds = XPUI.soundKit.mount(document.querySelector(".xpui-sound-kit"));

// inside a press of the visitor's, once they have turned sound on with sounds.choose("on"): otherwise nothing plays
showPanel(); // your own work
sounds.play("open");`,
  rest() {},
};
