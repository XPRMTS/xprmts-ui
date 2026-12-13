import type { Demo, DemoFor, Scene } from "../../core/demo.ts";
import type { mount } from "./toast.ts";

type Toast = ReturnType<typeof mount>;

/** The sample has no work to do, so it waits. */
const WORK_MS = 1000;
/** Until the message stands. */
const COMES_MS = 600;

const putsBack: Scene<Toast> = async (toast, { wait }) => {
  await wait(WORK_MS);
  toast.show("Back in Files");
  await wait(COMES_MS);
};
const staysAway: Scene<Toast> = async (toast, { wait }) => {
  await wait(WORK_MS);
  toast.show("They are still in the archive", { act: "Try again", value: "3 files", trouble: true });
  await wait(COMES_MS);
};

export const demo: Demo<Toast> = {
  answer: { on: "xpui-toast-act", endings: { "Back in Files": putsBack, "Still in the archive": staysAway }, fails: "Still in the archive" },
  play: { none: "A message without a cause would be untrue." },
  connect: `// in a <script type="module">, so that it runs after the toast's own script
const toast = XPUI.toast.mount(document.querySelector(".xpui-toast"));
// with the chosen rows of your list. Show it first, then take them out:
//   toast.show("2 files archived", { act: "Undo", value: "2 files", takes: rows });
//   for (const row of rows) row.remove();
// one more right after it: "3 files archived", with all three rows in takes

toast.root.addEventListener("xpui-toast-act", async ({ detail }) => {
  try {
    await putBack(detail.value); // your own work. Rows that are back at once come out of the message
    toast.show("Back in Files");
  } catch {
    toast.show("They are still in the archive", { act: "Try again", value: detail.value, trouble: true });
  }
});`,
  rest: (toast) => toast.reset(),
};

const archives: Scene<Toast> = async (toast, { wait }) => {
  await wait(WORK_MS);
  toast.show("Invoice 0142.pdf archived");
  await wait(COMES_MS);
};
const isStillOpen: Scene<Toast> = async (toast, { wait }) => {
  await wait(WORK_MS);
  toast.show("Invoice 0142.pdf is still open", { act: "Try again", value: "Invoice 0142.pdf", trouble: true });
  await wait(COMES_MS);
};

export const demoFor: DemoFor<Toast> = ({ holds }) => {
  if (holds === "plain") {
    return {
      ...demo,
      answer: { none: "It says that something is done, and asks for nothing." },
      connect: `// in a <script type="module">, so that it runs after the toast's own script
const toast = XPUI.toast.mount(document.querySelector(".xpui-toast"));

async function save() {
  try {
    await saveDraft(); // your own work
    toast.show("Draft saved");
  } catch {
    toast.show("Draft not saved", { act: "Try again", trouble: true });
  }
}
save();`,
    };
  }
  if (holds !== "trouble") return demo;
  return {
    ...demo,
    answer: { on: "xpui-toast-act", endings: { Archived: archives, "Still open": isStillOpen }, fails: "Still open" },
    connect: `// in a <script type="module">, so that it runs after the toast's own script
const toast = XPUI.toast.mount(document.querySelector(".xpui-toast"));

toast.root.addEventListener("xpui-toast-act", async ({ detail }) => {
  try {
    await archive(detail.value); // your own work
    toast.show("Invoice 0142.pdf archived");
  } catch {
    toast.show("Invoice 0142.pdf is still open", { act: "Try again", value: detail.value, trouble: true });
  }
});`,
  };
};
