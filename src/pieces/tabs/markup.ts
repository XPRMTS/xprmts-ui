import { attributes, html, type Html } from "../../core/index.ts";

export interface Tab {
  readonly name: string;
  readonly body: Html;
}

export interface TabsMarkup {
  /** What the row of tabs is about, for a screen reader. */
  readonly label: string;
  readonly tabs: readonly Tab[];
  /** Which one is open when the page opens, from 0. */
  readonly index?: number;
  /** The ids begin with it, and a link to `#<id>-2` opens the second one. Two copies may have the same: the script tells them apart. */
  readonly id?: string;
  /** "enter" for contents that are heavy to load. */
  readonly opens?: "arrows" | "enter";
  /** The tabs share the whole width, also where there is a lot of it. */
  readonly share?: boolean;
  /** CSS class supplied by the parent component. */
  readonly className?: string;
}

/** Tabs inside another piece. They have no `data-xpui`: the piece around them mounts them, with `mountTabs` from inside.ts. */
export function tabsMarkup({ className, opens = "arrows", share = false, ...words }: TabsMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-tabs" : `xpui-tabs ${className}`,
    ...(opens !== "arrows" && { "data-xpui-opens": opens }),
    ...(share && { "data-xpui-share": "true" }),
  });
  return tabsTag(root, words);
}

/** Each tab is a link to its panel: without JavaScript all panels stand one under the other, and the row goes to them. */
export function tabsTag(root: Html, { label, tabs, index = 0, id = "xpui-tabs" }: Omit<TabsMarkup, "className" | "opens" | "share">): Html {
  const isOpen = (i: number): boolean => i === index;
  return html`<div ${root}><div class="xpui-tabs__row" role="tablist" aria-label="${label}">${tabs.map(
    ({ name }, i) =>
      html`<a class="xpui-tabs__tab" ${attributes({ role: "tab", id: `${id}-${i + 1}-tab`, href: `#${id}-${i + 1}`, "aria-controls": `${id}-${i + 1}`, "aria-selected": String(isOpen(i)), draggable: "false" })}><span class="xpui-tabs__name">${name}</span></a>`,
  )}</div><div class="xpui-tabs__box">${tabs.map(
    ({ body }, i) =>
      html`<div class="xpui-tabs__panel" ${attributes({ role: "tabpanel", id: `${id}-${i + 1}`, "aria-labelledby": `${id}-${i + 1}-tab`, tabindex: "0", ...(isOpen(i) && { "data-xpui-open": "" }) })}>${body}</div>`,
  )}</div></div>`;
}

/** Names with a value each: the rows that most settings and lists come down to. */
export const rowsMarkup = (rows: readonly (readonly [name: string, value: string])[]): Html =>
  html`<dl class="xpui-tabs__rows">${rows.map(([name, value]) => html`<div><dt>${name}</dt><dd>${value}</dd></div>`)}</dl>`;
