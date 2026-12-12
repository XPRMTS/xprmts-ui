import type { Demo } from "../../core/demo.ts";
import type { mount } from "./pagination.ts";

type Pagination = ReturnType<typeof mount>;

/** Out and back. Slow at both ends, as a hand is. */
const RUN_MS = 4200;

export const demo: Demo<Pagination> = {
  answer: { none: "The row answers under the visitor's own hand, and a page that has changed needs no word back." },
  /** The open blade runs from the page you are on to the end further away, and back. It only points: nobody is sent anywhere. */
  async play(row, { wait }) {
    const { page, pages } = row;
    const end = page - 1 > pages - page ? 1 : pages;
    await wait(RUN_MS, (share) => row.point(Math.round(page + ((end - page) * (1 - Math.cos(2 * Math.PI * share))) / 2)));
  },
  connect: `// in a <script type="module">, so that it runs after the row's own script
const row = XPUI.pagination.mount(document.querySelector(".xpui-pagination"));

row.root.addEventListener("xpui-pagination-change", (event) => {
  event.preventDefault(); // leave this line out, and the browser follows the link
  showPage(event.detail.page); // your own work
});`,
  rest: (row) => row.point(),
};
