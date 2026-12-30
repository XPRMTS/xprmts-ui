import type { Demo } from "../../core/demo.ts";
import type { mount } from "./live-readout.ts";

type Readout = ReturnType<typeof mount>;

/** Initial display state for restoring after playback. */
const before = new WeakMap<HTMLElement, ReturnType<Readout["now"]>>();

export const demo: Demo<Readout> = {
  answer: { none: "A press only holds its number, and there is nothing to ask the page." },
  /** A minute ago it was 830. It is held at 918 while the small one runs on past a thousand, catches up, and then nothing comes in for a while. */
  async play(readout, { wait }) {
    before.set(readout.root, readout.now());
    readout.set("918", "+88 in the last minute");
    await wait(1400);
    readout.hold(true);
    for (const [number, change] of [["964", "+134 in the last minute"], ["1,012", "+182 in the last minute"], ["1,046", "+216 in the last minute"]] as const) {
      await wait(900);
      readout.set(number, change);
    }
    await wait(900);
    readout.hold(false);
    await wait(1600);
    readout.set(null, "Stopped just now", "stopped");
    await wait(1600);
  },
  connect: `// in a <script type="module">, so that it runs after the readout's own script
const readout = XPUI.liveReadout.mount(document.querySelector(".xpui-live-readout"));

record("1,046"); // your own work
readout.set("1,046", "+216 in the last minute"); // as often as you like: a screen reader hears it every ten seconds at most
// when nothing comes in: readout.set(null, "Stopped at 11:20", "stopped")`,
  rest(readout) {
    const was = before.get(readout.root);
    before.delete(readout.root);
    if (!was) return;
    readout.hold(false);
    readout.set(was.number, was.change, was.state);
  },
};
