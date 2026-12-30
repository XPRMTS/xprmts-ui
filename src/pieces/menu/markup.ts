import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface MenuItem {
  readonly label: string | Html;
  /** What the page is told when this one is chosen. */
  readonly value: string;
  /** A picture of 16 by 16, drawn in lines. Give one to every choice, or to none. */
  readonly icon?: Html;
  /** It is a link then, and goes there. */
  readonly href?: string;
  /** A key that chooses it, while the focus is on the menu or its button: `F2`, `Delete`, `Control+D`. `shown` is how it stands there. */
  readonly key?: { readonly press: string; readonly shown: string };
  /** It can be seen, and not chosen now. */
  readonly off?: boolean;
  /** It takes something away: pointed at, it has the colour of trouble. Put it last: a line stands before it. */
  readonly takesAway?: boolean;
}

export interface MenuWords {
  /** On the button: what comes. */
  readonly label: string | Html;
  /** The menu's name for a screen reader: "Options for Brand guide.pdf". */
  readonly name: string;
  readonly items: readonly MenuItem[];
}

export interface MenuMarkup extends MenuWords {
  /** The menu's id. Two copies may have the same one: the script tells them apart. */
  readonly id?: string;
  readonly side?: "below" | "above";
  readonly align?: "start" | "center" | "end";
  /** Render the panel inline on initial load. */
  readonly stands?: boolean;
  /** CSS class supplied by the parent component. */
  readonly className?: string;
}

/** A menu inside another piece. It has no `data-xpui`: the piece around it mounts it, with `mountMenus` from inside.ts. */
export function menuMarkup({ className, side = "below", align = "start", stands = false, ...words }: MenuMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-menu" : `xpui-menu ${className}`,
    ...(side !== "below" && { "data-xpui-side": side }),
    ...(align !== "start" && { "data-xpui-align": align }),
    ...(stands && { "data-xpui-stands": "true" }),
  });
  return menuTag(root, { ...words, ...(stands && { at: side }) });
}

const chevron = html`<svg class="xpui-opener__chevron" viewBox="0 0 12 8" aria-hidden="true"><path d="M2 2 6 6 10 2"/></svg>`;

function itemTag({ label, value, icon, href, key, off, takesAway }: MenuItem): Html {
  const tag = attributes({
    class: "xpui-menu__item",
    role: "menuitem",
    "data-xpui-value": value,
    ...(href === undefined ? { type: "button" } : { href }),
    ...(key && { "aria-keyshortcuts": key.press }),
    ...(off && { "aria-disabled": "true" }),
    ...(takesAway && { "data-xpui-takes-away": "" }),
  });
  const inside = html`<span class="xpui-menu__row">${icon ?? ""}<span class="xpui-menu__label">${label}</span>${key ? html`<span class="xpui-menu__key" aria-hidden="true">${key.shown}</span>` : ""}</span>`;
  return href === undefined ? html`<button ${tag}>${inside}</button>` : html`<a ${tag}>${inside}</a>`;
}

/**
 * `popovertarget` is for a page without JavaScript: there the browser itself opens and closes the menu. With `at` it stands
 * open on that side of the button.
 */
export function menuTag(root: Html, { label, name, items, id = "xpui-menu", at }: MenuWords & { readonly id?: string; readonly at?: "below" | "above" }): Html {
  const opener = buttonMarkup({
    label: html`${label}${chevron}`,
    kind: "quiet",
    size: "small",
    className: "xpui-menu__opener xpui-opener",
    extra: { "aria-haspopup": "menu", "aria-expanded": String(at !== undefined), "aria-controls": id, ...(!at && { popovertarget: id }) },
  });
  const panel = attributes({ class: "xpui-menu__panel", id, role: "menu", "aria-label": name, tabindex: "-1", ...(!at && { popover: "manual" }) });
  return html`<div ${root} ${at ? attributes({ "data-xpui-at": at }) : ""}>${opener}<div ${panel}><div class="xpui-menu__list" data-xpui-scroll>${items.map(itemTag)}</div></div></div>`;
}
