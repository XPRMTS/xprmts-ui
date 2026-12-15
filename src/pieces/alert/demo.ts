import type { Demo, DemoFor, Scene } from "../../core/demo.ts";
import type { mount } from "./alert.ts";

type Alert = ReturnType<typeof mount>;

/** Each sample page takes a while, so that it can be followed. */
const PAGE_MS = 700;

const exportsUpTo =
  (last: number, end: "done" | "fail", title: string, text: string): Scene<Alert> =>
  async (alert, { wait }) => {
    const run = alert.start({ title: "Exporting", text: "9 of 14 pages ready." });
    await wait(PAGE_MS);
    for (let ready = 10; ready <= last; ready++) {
      run.step({ ready, text: `${ready} of 14 pages ready.` });
      await wait(PAGE_MS);
    }
    run[end]({ title, text });
    await wait(900);
  };

export const demo: Demo<Alert> = {
  answer: {
    on: "xpui-alert-act",
    endings: {
      "Export finished": exportsUpTo(14, "done", "Export finished", "All 14 pages are ready."),
      "Stopped again": exportsUpTo(11, "fail", "Export stopped", "The pages so far are kept."),
    },
    fails: "Stopped again",
  },
  play: { none: "It stays as it is until something really changes." },
  connect: `// in a <script type="module">, so that it runs after the alert's own script
const alert = XPUI.alert.mount(document.querySelector(".xpui-alert"));

alert.root.addEventListener("xpui-alert-act", async () => {
  const run = alert.start({ title: "Exporting", text: "9 of 14 pages ready." });
  try {
    await exportPages((ready) => run.step({ ready, text: ready + " of 14 pages ready." }), run.signal); // your own work
    run.done({ title: "Export finished", text: "All 14 pages are ready." });
  } catch {
    run.fail({ title: "Export stopped", text: "The pages so far are kept." });
  }
});`,
  rest: (alert) => alert.reset(),
};

interface Case {
  readonly started: readonly [string, string];
  readonly done: readonly [string, string];
  readonly failed: readonly [string, string];
  readonly work: string;
}
const CASES: Readonly<Record<string, Case>> = {
  trouble: { started: ["Saving your changes", "They are sent to the server. You can go on working."], done: ["Saved", "The connection is back."], failed: ["Still not saved", "There is no connection yet."], work: "save" },
  warning: { started: ["Making room", "One moment."], done: ["There is room again", "18 GB of 50 GB are free."], failed: ["Storage is still full", "Nothing could be moved."], work: "makeRoom" },
  notice: { started: ["Asking for access", "One moment."], done: ["Asked for access", "The owner has your message."], failed: ["Not sent", "Ask again in a moment."], work: "askForAccess" },
};

function demoOf({ started, done, failed, work }: Case): Demo<Alert> {
  const ends = (end: "done" | "fail", [title, text]: readonly [string, string]): Scene<Alert> => async (alert, { wait }) => {
    const run = alert.start({ title: started[0], text: started[1] });
    await wait(1900);
    run[end]({ title, text });
    await wait(900);
  };
  return {
    ...demo,
    answer: { on: "xpui-alert-act", endings: { [done[0]]: ends("done", done), [failed[0]]: ends("fail", failed) }, fails: failed[0] },
    connect: `// in a <script type="module">, so that it runs after the alert's own script
const alert = XPUI.alert.mount(document.querySelector(".xpui-alert"));

alert.root.addEventListener("xpui-alert-act", async () => {
  const run = alert.start({ title: "${started[0]}", text: "${started[1]}" });
  try {
    await ${work}(); // your own work
    run.done({ title: "${done[0]}", text: "${done[1]}" });
  } catch {
    run.fail({ title: "${failed[0]}", text: "${failed[1]}" });
  }
});`,
  };
}

export const demoFor: DemoFor<Alert> = ({ tone, counts, answer }) => {
  if (answer === false || tone === "done") {
    return {
      ...demo,
      answer: { none: answer === false ? "It tells something, and asks for nothing." : "Its answer leads somewhere else, so nothing changes here." },
      connect: `// in a <script type="module">, so that it runs after the alert's own script
const alert = XPUI.alert.mount(document.querySelector(".xpui-alert"));

async function openFiles() {
  await unlock(); // your own work
  alert.show({ title: "Files are open again", text: "Everybody in the project can change them." });
}
openFiles(); // and alert.close() gives its room back to the page`,
    };
  }
  return counts === false ? demoOf(CASES[String(tone ?? "warning")]!) : demo;
};
