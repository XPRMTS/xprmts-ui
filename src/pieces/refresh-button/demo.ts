import type { Demo, Scene } from "../../core/demo.ts";
import { CHECK, FAILURE, type mount } from "./refresh-button.ts";

type Refresh = ReturnType<typeof mount>;

/** Only the example supplies the wait and the answer. */
const check = (words?: string): Scene<Refresh> => async (button, { wait }) => {
  const run = button.start();
  if (!run) return;
  await wait(1200);
  if (words) run.done(words);
  else run.fail(FAILURE);
  await wait(650);
};

export const demo: Demo<Refresh> = {
  answer: {
    on: CHECK,
    endings: { Updated: check("Updated"), "Try again": check() },
    fails: "Try again",
  },
  play: { none: "The arrow turns only when someone asks for a check." },
  connect: `// In a module after the button's script
const refresh = XPUI.refreshButton.mount(document.querySelector(".xpui-refresh-button"));

refresh.root.addEventListener("xpui-refresh-button-check", async () => {
  const run = refresh.start();
  if (!run) return;
  try {
    await checkForUpdates(); // your own work
    run.done("Updated");
  } catch {
    run.fail("Refresh failed, so try again.");
  }
});`,
  rest: (button) => button.reset(),
};
