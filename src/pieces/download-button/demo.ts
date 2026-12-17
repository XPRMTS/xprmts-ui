import type { Demo, DemoFor, Scene } from "../../core/demo.ts";
import { events, sampleSize } from "./constants.ts";
import type { mount } from "./download-button.ts";

type Button = ReturnType<typeof mount>;

// A local text file, a wave drawn one line at a time. Only count chunks already in the file.
const wave = Array.from({ length: 50 }, (_, i) => {
  const indent = Math.round(37 + 36 * Math.sin(i * Math.PI / 25));
  return (" ".repeat(indent) + "....").padEnd(79) + "\n";
}).join("");

const receive = (known: boolean, fails: boolean): Scene<Button> => async (button, { wait }) => {
  const run = button.start();
  const chunk = new Blob([wave.repeat(60)]);
  const parts: Blob[] = [];
  for (let loaded = 0; loaded < sampleSize;) {
    await wait(230);
    if (run.signal.aborted) return;
    if (fails && loaded >= sampleSize / 2) {
      run.fail();
      return;
    }
    parts.push(chunk);
    loaded += chunk.size;
    run.progress(loaded, known ? sampleSize : undefined);
  }
  const url = URL.createObjectURL(new Blob(parts, { type: "text/plain" }));
  run.signal.addEventListener("abort", () => URL.revokeObjectURL(url));
  button.root.addEventListener(events.open, () => {
    button.root.ownerDocument.defaultView?.open(url, "_blank", "noopener");
  }, { signal: run.signal });
  run.done();
};

const example = (known: boolean): Demo<Button> => ({
  answer: {
    on: events.start,
    endings: { Open: receive(known, false), "Try again": receive(known, true) },
    fails: "Try again",
  },
  play: { none: "Only a press starts a download." },
  connect: `// In a module after the button's script. Your download returns a URL for the file.
const button = XPUI.downloadButton.mount(document.querySelector(".xpui-download-button"));
let file;
button.root.addEventListener("xpui-download-button-start", async ({ detail }) => {
  try {
    // Report bytes as they arrive with progress(loaded${known ? ", total" : ""}).
    const url = await downloadFile(detail.signal, detail.progress); // your own work
    if (detail.signal.aborted) return;
    file = url;
    detail.done();
  } catch {
    detail.fail();
  }
});
button.root.addEventListener("xpui-download-button-open", () => {
  window.open(file, "_blank", "noopener");
});`,
  rest: (button) => button.reset(),
});

export const demo = example(true);
const unknown = example(false);
export const demoFor: DemoFor<Button> = ({ known }) => known === false ? unknown : demo;
