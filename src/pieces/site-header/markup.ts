import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { navFoot, navigationMarkup, navRow, panelOf, type NavEntry, type NavLink } from "../navigation-menu/markup.ts";

export interface HeaderMarkup {
  readonly name: string | Html;
  readonly home?: string;
  readonly entries: readonly NavEntry[];
  /** The one thing to do here. Both copies of it, in the row and in the menu, carry `data-xpui-does="main"`. */
  readonly button: string;
  readonly id?: string;
}

const draw = (line: string): Html => html`<svg class="xpui-button__icon" viewBox="0 0 16 16" aria-hidden="true"><path d="${line}"/></svg>`;

/** The row, and the same links once more in a dialog for where there is no room. The panels of the row stand below `data-xpui-bar`. */
export const headerInside = ({ name, home = "/", entries, button, id = "xpui-site-header" }: HeaderMarkup): Html => {
  const own = html`<a class="xpui-site-header__name" ${attributes({ href: home })}>${name}</a>`;
  const groups = groupsOf(entries);
  const count = groups.reduce((sum, { title, links }) => sum + links.length + (title ? 1 : 0), 0);
  let i = 0;
  /** How far down it stands, from 0 to 1: it comes as soon as the menu has grown past it. */
  const at = (): Html => html`style="--xpui-site-header-at: ${(i++ / count).toFixed(2)}"`;
  return html`<div class="xpui-site-header__bar" data-xpui-bar>${own}${navigationMarkup(entries, id)}${buttonMarkup({ label: button, className: "xpui-site-header__button", extra: { "data-xpui-does": "main" } })}${buttonMarkup({
    label: draw("M2.5 5.5h11M2.5 10.5h11"),
    kind: "quiet",
    icon: "only",
    className: "xpui-site-header__open",
    extra: { "aria-label": "Open the menu", "aria-haspopup": "dialog" },
  })}</div><dialog class="xpui-site-header__menu" aria-label="Menu"><div class="xpui-site-header__bar">${own}${buttonMarkup({
    label: draw("M4 4l8 8M12 4l-8 8"),
    kind: "quiet",
    icon: "only",
    className: "xpui-site-header__close",
    extra: { "aria-label": "Close the menu" },
  })}</div><nav class="xpui-site-header__links" aria-label="Main">${groups.map(
    ({ title, links }) =>
      html`<div class="xpui-site-header__group">${title ? html`<p class="xpui-site-header__title" ${at()}>${title}</p>` : ""}<ul class="xpui-site-header__rows">${links.map((link) => html`<li ${at()}>${link}</li>`)}</ul></div>`,
  )}</nav><div class="xpui-site-header__below" style="--xpui-site-header-at: 1">${buttonMarkup({ label: button, extra: { "data-xpui-does": "main", "data-xpui-wide": "true" } })}</div></dialog>`;
};

/** In the menu nothing opens a second time: what is behind one word stands as a group of its own, under that word. */
function groupsOf(entries: readonly NavEntry[]): { readonly title?: string; readonly links: readonly Html[] }[] {
  const alone = entries.filter((entry): entry is NavLink => "href" in entry);
  const groups = entries.flatMap((entry) => {
    const panel = panelOf(entry);
    return panel ? [{ title: entry.words, links: [...panel.rows.map(navRow), ...(panel.foot ? [navFoot(panel.foot)] : [])] }] : [];
  });
  return [{ links: alone.map(({ words, ...link }) => navRow({ label: words, ...link })) }, ...groups].filter(({ links }) => links.length > 0);
}
