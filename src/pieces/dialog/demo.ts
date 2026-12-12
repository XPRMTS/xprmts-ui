import type { Demo, DemoFor, Scene } from "../../core/demo.ts";
import type { mount } from "./dialog.ts";

type Dialog = ReturnType<typeof mount>;

/** The sample has no work to do, so it waits. How much of it is over nobody would know of a real one, so it shows no share. */
const WORK_MS = 1500;

/** The page's component list can ask for an ending by its name while the dialog is closed: then it opens first. */
async function begin(dialog: Dialog, wait: (ms: number) => Promise<void>): Promise<void> {
  if (!dialog.isOpen) {
    dialog.open();
    await wait(500);
  }
  dialog.setWorking(true);
  await wait(WORK_MS);
}
const well: Scene<Dialog> = async (dialog, { wait }) => {
  await begin(dialog, wait);
  dialog.done();
  await wait(900);
};
const badly: Scene<Dialog> = async (dialog, { wait }) => {
  await begin(dialog, wait);
  dialog.fail();
};

/** Only one that stands open on the page moves by itself. The others would open over what somebody is reading. */
const fold: Scene<Dialog> = async (dialog, { wait }) => {
  dialog.close();
  await wait(1100);
  dialog.open();
  await wait(700);
};

const connect = `// in a <script type="module">, so that it runs after the dialog's own script
const dialog = XPUI.dialog.mount(document.querySelector(".xpui-dialog"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

dialog.root.addEventListener("xpui-dialog-answer", async ({ detail }) => {
  dialog.setWorking(true); // it stays open. Without this it closes at once
  try {
    await send(detail); // your own work. With a field, detail.value is what was typed
    dialog.done();
  } catch {
    dialog.fail("That did not work. Nothing has changed."); // it stands in the dialog, and is read out
  }
});
// around an open dialog the page is silent, so a screen reader hears this only once it has closed
dialog.root.addEventListener("xpui-dialog-toggle", ({ detail }) => {
  status.textContent = detail.reason === "answer" ? "Done" : "";
});`;

const demoWith = (done: string, play: Demo<Dialog>["play"]): Demo<Dialog> => ({
  answer: { on: "xpui-dialog-answer", endings: { [done]: well, "Try again": badly }, fails: "Try again" },
  play,
  connect,
  rest(dialog) {
    if (dialog.isOpen) dialog.close();
    if (dialog.root.getAttribute("data-xpui-stands") === "true") dialog.open();
  },
});

const DONE: Readonly<Record<string, string>> = { question: "Deleted", field: "Renamed", long: "Handed over" };

const waits = { none: "It opens over the page, and only someone who presses its button asks for that." } as const;

export const demo = demoWith(DONE.question!, waits);

export const demoFor: DemoFor<Dialog> = ({ holds = "question", stands = false }) =>
  holds === "question" && !stands ? demo : demoWith(DONE[holds as string]!, stands ? fold : waits);
