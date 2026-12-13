import type { Demo, Scene } from "../../core/demo.ts";
import { ASK, defaults, type mount } from "./load-more.ts";
import { BATCH, sample } from "./samples.ts";

type LoadMore = ReturnType<typeof mount>;

/** The sample has no server, so the fetch takes a moment of our own. */
const WORK_MS = 900;

/** What this demo added, so that `rest` can take it away again. The rows are the page's own, not the piece's. */
const added = new WeakMap<HTMLElement, HTMLElement[]>();

function addRows(root: HTMLElement): void {
  const list = root.querySelector(".xpui-load-more__list")!;
  const total = Number(root.getAttribute("data-xpui-total")) || defaults.total;
  const have = list.children.length;
  const more: HTMLElement[] = [];
  for (let n = have + 1; n <= Math.min(total, have + BATCH); n++) {
    const row = root.ownerDocument.createElement("li");
    row.className = "xpui-load-more__row";
    for (const [name, words] of [["title", sample(n).title], ["line", sample(n).line]] as const) {
      const part = root.ownerDocument.createElement("span");
      part.className = `xpui-load-more__${name}`;
      part.textContent = words;
      row.append(part);
    }
    list.append(row);
    more.push(row);
  }
  added.set(root, [...(added.get(root) ?? []), ...more]);
}

const load: Scene<LoadMore> = async (more, { wait }) => {
  more.setWorking(true);
  await wait(WORK_MS);
  addRows(more.root);
  more.done();
};

const refuse: Scene<LoadMore> = async (more, { wait }) => {
  more.setWorking(true);
  await wait(WORK_MS);
  more.fail();
};

export const demo: Demo<LoadMore> = {
  answer: { on: ASK, endings: { Loaded: load, "Try again": refuse }, fails: "Try again" },
  play: { none: "It would add rows to a list that nobody asked to grow." },
  connect: `// in a <script type="module">, so that it runs after the piece's own script
const more = XPUI.loadMore.mount(document.querySelector(".xpui-load-more"));
const list = more.root.querySelector(".xpui-load-more__list");

// comes only when the button is pressed and takes it: a click on a row or on the count is not an ask.
// The rows are yours: add them, then say so
more.root.addEventListener("xpui-load-more-ask", async () => {
  more.setWorking(true); // or setWorking(true, 0.4) when you know how far it is
  try {
    await addRows(list); // your own work: fetch the next ones and add them as <li class="xpui-load-more__row">
    more.done(); // it counts what is there, and the new rows come in
  } catch {
    more.fail(); // the count says so, and the button says "Try again"
  }
});`,
  rest(more) {
    for (const row of added.get(more.root) ?? []) row.remove();
    added.delete(more.root);
    more.reset();
  },
};
