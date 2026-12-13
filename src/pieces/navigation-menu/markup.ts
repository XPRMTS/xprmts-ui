import { attributes, html, type Html } from "../../core/index.ts";

export interface NavLink {
  readonly words: string;
  readonly href: string;
  /** The page someone is on. */
  readonly here?: boolean;
}
/** One place to go, in a panel: a title, and a sentence that says what is there. */
export interface NavRow {
  readonly label: string;
  readonly text?: string;
  readonly href: string;
  readonly here?: boolean;
  /** A word or two beside the title, such as "New". One row of a panel at most. */
  readonly tag?: string;
}
export interface NavPanel {
  /** Stands at the right of the line at the top, across from the name of the entry: words that are true of what is listed, or a small thing such as our status light. */
  readonly fact?: string | Html;
  readonly rows: readonly NavRow[];
  /** The one thing to do from here, below the rows. */
  readonly foot?: { readonly label: string; readonly href: string };
}
/** A link, a word with a panel, or a word with a few plain links behind it. */
export type NavEntry = NavLink | { readonly words: string; readonly panel: NavPanel } | { readonly words: string; readonly links: readonly NavLink[] };

export interface NavOptions {
  /** Goes in front of the ids of the panels, so it has to be there once on a page. */
  readonly id?: string;
  /** The panels stand on the page, below the row, and one of them is open from the start. */
  readonly stands?: boolean;
}

const draw = (name: string, line: string): Html => html`<svg class="${`xpui-navigation-menu__${name}`}" viewBox="0 0 16 16" aria-hidden="true"><path d="${line}"/></svg>`;
const chevron = draw("chevron", "M4 6.2l4 4 4-4");
const arrow = draw("arrow", "M3 8h10M9 4l4 4-4 4");
const current = (here = false): Record<string, string> => (here ? { "aria-current": "page" } : {});

/** What is behind a word, in one shape. Nothing for a plain link. */
export function panelOf(entry: NavEntry): NavPanel | undefined {
  if ("panel" in entry) return entry.panel;
  if ("links" in entry) return { rows: entry.links.map(({ words, ...link }) => ({ label: words, ...link })) };
  return undefined;
}

/** The header's phone menu shows the same rows. */
export const navRow = ({ label, text, href, here, tag }: NavRow): Html =>
  html`<a class="xpui-navigation-menu__row" ${attributes({ href, ...current(here) })}><span class="xpui-navigation-menu__title">${label}${tag ? html`<span class="xpui-navigation-menu__tag">${tag}</span>` : ""}<span class="xpui-navigation-menu__here" aria-hidden="true">You are here</span></span>${text ? html`<span class="xpui-navigation-menu__text">${text}</span>` : ""}${arrow}</a>`;

export const navFoot = ({ label, href }: NonNullable<NavPanel["foot"]>): Html => html`<a class="xpui-navigation-menu__foot" href="${href}">${label}${arrow}</a>`;

const part = (inside: Html, i: number): Html => html`<div class="xpui-navigation-menu__part" style="--xpui-navigation-menu-i: ${i}">${inside}</div>`;

function panelInside(words: string, { fact, rows, foot }: NavPanel): Html {
  const head = fact ? [html`<p class="xpui-navigation-menu__head"><span>${words}</span><span>${fact}</span></p>`] : [];
  const below = foot ? [navFoot(foot)] : [];
  return html`${head.map(part)}<ul class="xpui-navigation-menu__rows">${rows.map((row, i) => html`<li class="xpui-navigation-menu__part" style="--xpui-navigation-menu-i: ${i + head.length}">${navRow(row)}</li>`)}</ul>${below.map((inside) => part(inside, head.length + rows.length))}`;
}

const isHere = (entry: NavEntry): boolean => ("href" in entry ? entry.here === true : panelOf(entry)!.rows.some(({ here }) => here));

export function navigationInside(entries: readonly NavEntry[], { id = "xpui-navigation", stands = false }: NavOptions = {}): Html {
  const first = Math.max(entries.findIndex((entry) => panelOf(entry) && isHere(entry)), entries.findIndex(panelOf));
  const inEntry = (entry: NavEntry, i: number): Html => {
    const word = html`<span class="xpui-navigation-menu__word">${entry.words}</span>`;
    const panel = panelOf(entry);
    if (!panel) return html`<a class="xpui-navigation-menu__item" ${attributes({ href: (entry as NavLink).href, ...current(isHere(entry)) })}>${word}</a>`;
    const own = `${id}-${i}`;
    const plain = panel.rows.every(({ text }) => !text) && !panel.fact;
    const root = attributes({ id: own, role: "group", "aria-label": entry.words, ...(stands ? (i === first ? {} : { hidden: "" }) : { popover: "" }), ...(plain && { "data-xpui-plain": "" }) });
    return html`<button class="xpui-navigation-menu__item" type="button" ${attributes(stands ? { "aria-expanded": String(i === first), "aria-controls": own } : { popovertarget: own })}>${word}${chevron}</button><div class="xpui-navigation-menu__panel" ${root}>${panelInside(entry.words, panel)}</div>`;
  };
  return html`<ul class="xpui-navigation-menu__list">${entries.map((entry, i) => html`<li class="xpui-navigation-menu__entry" ${attributes(isHere(entry) ? { "data-xpui-here": "" } : {})}>${inEntry(entry, i)}</li>`)}</ul><div class="xpui-navigation-menu__ground" aria-hidden="true" ${stands ? "" : html`popover="manual"`}><div class="xpui-navigation-menu__sheet"></div><div class="xpui-navigation-menu__line"></div></div>`;
}

/** A navigation inside another piece. Its panels stand below the nearest element around it with `data-xpui-bar`. */
export const navigationMarkup = (entries: readonly NavEntry[], id: string): Html => html`<nav class="xpui-navigation-menu" aria-label="Main">${navigationInside(entries, { id })}</nav>`;
