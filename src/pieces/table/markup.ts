import { attributes, html, type Html } from "../../core/index.ts";

export interface Column {
  readonly head: string;
  /** Numbers stand on the right, and the longest of the column has the longest bar. */
  readonly numbers?: boolean;
}

/** What a cell says, or what it says and what it counts as: `["64 m²", 64]`. */
export type Cell = string | readonly [says: string, counts: number];

export interface TableMarkup {
  readonly label: string;
  /** The first is the name of a row. The next two stay where it is narrow, and the others wait in a row below. */
  readonly columns: readonly Column[];
  readonly rows: readonly (readonly Cell[])[];
  /** By which column the rows you give are sorted already. */
  readonly sorted?: { readonly column: number; readonly down?: boolean };
}

const KEPT = 3;
const arrow = html`<svg class="xpui-table__arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2v8M2.8 6.8L6 10l3.2-3.2"/></svg>`;
const chevron = html`<svg class="xpui-table__chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.2l4 4 4-4"/></svg>`;
const says = (cell: Cell | undefined): string => (typeof cell === "string" ? cell : (cell?.[0] ?? ""));
/** The sign stays on the line of the last word, as long as that is a word that fits. */
function opens(name: string): Html {
  const [, before, last] = name.match(/^(.*\s)?(\S{1,12})$/) ?? [];
  return last ? html`${before ?? ""}<span class="xpui-table__last">${last}${chevron}</span>` : html`${name}${chevron}`;
}
const classOf = (column: Column, i: number): string => `xpui-table__cell${column.numbers ? " xpui-table__cell--number" : ""}${i >= KEPT ? " xpui-table__cell--other" : ""}`;

export function tableInside({ label, columns, rows, sorted }: TableMarkup): Html {
  const most = columns.map((_, i) => Math.max(0, ...rows.map((row) => (typeof row[i] === "object" ? row[i][1] : 0))));
  const others = columns.slice(KEPT);
  const head = columns.map((column, i) => {
    const order = sorted?.column === i ? { "aria-sort": sorted.down ? "descending" : "ascending" } : {};
    return html`<th scope="col" ${attributes({ class: classOf(column, i), ...order })}><button type="button" class="xpui-table__sort">${column.head}${arrow}</button></th>`;
  });
  const body = rows.map((row) => {
    const cells = columns.slice(1).map((column, at) => {
      const cell = row[at + 1];
      const value = typeof cell === "object" ? html`data-xpui-value="${cell[1]}" style="--xpui-table-share: ${Math.max(0, cell[1] / (most[at + 1] || 1)).toFixed(3)}"` : "";
      return html`<td class="${classOf(column, at + 1)}" ${value}><span class="xpui-table__value">${says(cell)}</span></td>`;
    });
    // the others, two to a row, under the two that stay
    const more = others.length === 0 ? [] : Array.from({ length: Math.ceil(others.length / 2) }, (_, i) => [0, 1].map((k) => KEPT + i * 2 + k));
    return html`<tbody class="xpui-table__row"><tr class="xpui-table__main"><th scope="row" class="xpui-table__cell"><span class="xpui-table__name">${says(row[0])}</span>${
      others.length > 0 ? html`<button type="button" class="xpui-table__open" aria-expanded="false">${opens(says(row[0]))}</button>` : ""
    }</th>${cells}</tr>${more.map(
      (pair) =>
        html`<tr class="xpui-table__more"><td></td>${pair.map(
          (i) => html`<td>${columns[i] ? html`<div class="xpui-table__fold"><div class="xpui-table__other"><span class="xpui-table__what">${columns[i].head}</span> ${says(row[i])}</div></div>` : ""}</td>`,
        )}</tr>`,
    )}</tbody>`;
  });
  return html`<table class="xpui-table__table" ${attributes({ "aria-label": label })}><thead><tr>${head}</tr></thead>${body}</table>`;
}
