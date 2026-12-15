import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

export type Direction = "ascending" | "descending";
type Key = string | number;

/** Sorts numbers as numbers and words as people do, "Room 2" in front of "Room 10". What is the same keeps its order, and what is empty stays at the end. */
export function inOrder<Item>(items: readonly Item[], keyOf: (item: Item) => Key, direction: Direction): Item[] {
  const way = direction === "ascending" ? 1 : -1;
  const compare = (a: Key, b: Key): number => {
    if (a === "" || b === "") return Number(a === "") - Number(b === "");
    return way * (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" }));
  };
  return [...items].sort((a, b) => compare(keyOf(a), keyOf(b)));
}

/** Rows after this one no longer wait for the ones above: a long table is sorted just as fast. */
const LATEST = 8;

export const mount = createMount(defaults, ({ root, signal }) => {
  const heads = [...root.querySelectorAll<HTMLTableCellElement>("thead th")];
  const rows = (): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(".xpui-table__row")];

  function keyOf(row: HTMLElement, column: number): Key {
    const cell = row.querySelector("tr")!.cells[column]!;
    const value = cell.getAttribute("data-xpui-value");
    return value !== null ? Number(value) : (cell.querySelector(".xpui-table__name, .xpui-table__value")?.textContent?.trim() ?? "");
  }
  /** Sorts by a column, counted from 0. */
  function sort(column: number, direction: Direction = "ascending"): void {
    heads.forEach((head, i) => (i === column ? head.setAttribute("aria-sort", direction) : head.removeAttribute("aria-sort")));
    const were = rows();
    const sorted = inOrder(were, (row) => keyOf(row, column), direction);
    // each row comes the last bit from where it was, one after the other, and the bars run out with them
    for (const row of were) row.removeAttribute("data-xpui-from");
    void root.offsetWidth; // the browser sees that once, so the same movement can begin again
    for (const [i, row] of sorted.entries()) {
      const was = were.indexOf(row);
      row.setAttribute("data-xpui-from", was > i ? "below" : was < i ? "above" : "here");
      row.style.setProperty("--xpui-table-turn", String(Math.min(i, LATEST)));
      row.querySelector("tr")!.querySelectorAll("td").forEach((cell, i) => cell.toggleAttribute("data-xpui-sorted", i + 1 === column));
      row.parentNode!.append(row);
    }
  }
  function toggle(row: HTMLElement): void {
    row.removeAttribute("data-xpui-from"); // one that was open while it was sorted does not open again, and from here on it does
    const open = row.toggleAttribute("data-xpui-open");
    row.querySelector(".xpui-table__open")!.setAttribute("aria-expanded", String(open));
  }

  root.addEventListener(
    "click",
    ({ target }) => {
      const at = target as Element;
      const head = at.closest(".xpui-table__sort")?.closest("th");
      if (head) {
        const is = head.getAttribute("aria-sort");
        // the largest number first, and A first
        const first = head.classList.contains("xpui-table__cell--number") ? "descending" : "ascending";
        return sort(heads.indexOf(head), is === null ? first : is === "ascending" ? "descending" : "ascending");
      }
      const row = at.closest<HTMLElement>(".xpui-table__row");
      const button = row?.querySelector<HTMLElement>(".xpui-table__open");
      // only where it is narrow the button is there. On it a press is always one. Beside it words that someone marks to copy are none, and a link in a cell is its own
      if (!row || !button?.offsetParent || (!button.contains(at) && (at.closest("a, button") || root.ownerDocument.getSelection()?.isCollapsed === false))) return;
      toggle(row);
    },
    { signal },
  );
  const sorted = heads.findIndex((head) => head.hasAttribute("aria-sort"));
  if (sorted > 0) rows().forEach((row) => row.querySelector("tr")!.cells[sorted]!.setAttribute("data-xpui-sorted", ""));
  // without this script nothing could open a row, so only now the others wait in one
  root.setAttribute("data-xpui-folds", "");
  signal.addEventListener("abort", () => root.removeAttribute("data-xpui-folds"));
  return { sort };
});
