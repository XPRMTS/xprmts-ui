import type { Demo } from "../../core/demo.ts";
import type { mount } from "./waiting-indicator.ts";

type WaitingIndicator = ReturnType<typeof mount>;

export const demo: Demo<WaitingIndicator> = {
  answer: { none: "It only says that something is going on. How the work ends is told with done and fail." },
  play: async (copy, { wait }) => {
    copy.start();
    await wait(3400); // longer than its delay, so that it shows itself, and (on the page, which sets a short usual time) long enough to say that it takes longer
    copy.done("Access checked");
    await wait(1600);
  },
  connect: `// in a <script type="module">, so that it runs after the piece's own script
const waiting = XPUI.waitingIndicator.mount(document.querySelector(".xpui-waiting-indicator"));

waiting.start(); // it shows itself only if the work takes longer than a moment, and says so when it takes longer than usual
checkAccess() // your own work
  .then(() => waiting.done("Access checked")) // the line lands across its whole length
  .catch(() => waiting.fail("Could not check access"));`,
  rest: (copy) => copy.reset(),
};
