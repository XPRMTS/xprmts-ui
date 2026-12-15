import type { Demo } from "../../core/demo.ts";
import type { mount } from "./hold-to-burn.ts";

type HoldToBurn = ReturnType<typeof mount>;

/** Longer than the sample's hold, so that it is gone by then, whoever burnt it. */
const GONE_MS = 1900;

export const demo: Demo<HoldToBurn> = {
  answer: {
    on: "xpui-hold-to-burn-done",
    endings: {
      "It is deleted": async (piece, { wait }) => {
        piece.burn();
        await wait(GONE_MS);
      },
      "It could not be deleted": async (piece, { wait }) => {
        piece.burn();
        await wait(GONE_MS);
        piece.reset();
        await wait(1200);
      },
    },
    fails: "It could not be deleted",
  },
  play: { none: "It stands whole and waits. What burns without anyone touching it looks like a fault." },
  connect: `// in a <script type="module">, so that it runs after the piece's own script
const piece = XPUI.holdToBurn.mount(document.querySelector(".xpui-hold-to-burn"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

piece.root.addEventListener("xpui-hold-to-burn-done", async () => {
  try {
    await deleteIt(); // your own work
    status.textContent = "The contract is deleted";
  } catch {
    piece.reset(); // it comes back
    status.textContent = "That did not work. Nothing was deleted.";
  }
});
// "Put it back" sends "xpui-hold-to-burn-back": bring it back there`,
  rest: (piece) => piece.reset(),
};
