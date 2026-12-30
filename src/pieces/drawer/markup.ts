import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";
import { buttonMarkup, type ButtonWords } from "../button/markup.ts";

export interface DrawerWords {
  /** On the button that opens it. Leave it out when something else on the page calls `open()`. */
  readonly opener?: string | Html;
  /** What it is for, and its name for a screen reader. */
  readonly title: string;
  /** It scrolls; the title and the main button stay in view. Fields in it belong to the drawer's own form. */
  readonly body: Html;
  /** The visible way out. Whatever else has `data-xpui-close` closes it too. */
  readonly close?: string;
  /** The button below: say what it does, as in "Export". Leave it out where everything counts at once. */
  readonly main?: string | ButtonWords;
}

export interface DrawerMarkup extends DrawerWords {
  /** The drawer's id. Two copies may have the same one: the script tells them apart. */
  readonly id?: string;
  /** Where it comes from in a wide window. In a narrow one it always comes from below. */
  readonly edge?: "center" | "end" | "start" | "bottom";
  /** False: a press on the page around it does not close it. For what would be lost. */
  readonly outside?: boolean;
  /** Render the panel inline on initial load. */
  readonly stands?: boolean;
  /** CSS class supplied by the parent component. */
  readonly className?: string;
}

/** A drawer inside another piece. It has no `data-xpui`: the piece around it mounts it, with `mountDrawers` from inside.ts. */
export function drawerMarkup({ className, edge = "end", outside = true, ...words }: DrawerMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-drawer" : `xpui-drawer ${className}`,
    ...(edge !== "end" && { "data-xpui-edge": edge }),
    ...(!outside && { "data-xpui-outside": "false" }),
    ...(words.stands && { "data-xpui-stands": "true" }),
  });
  return drawerTag(root, words);
}

/** `command` is for a page without JavaScript: there the browser itself opens and closes it. */
export function drawerTag(root: Html, { opener, title, body, close = "Close", main, id = "xpui-drawer", stands = false }: Omit<DrawerMarkup, "className" | "edge" | "outside">): Html {
  const panel = attributes({ class: "xpui-drawer__window", id, "aria-labelledby": `${id}-title`, ...(stands && { open: "" }) });
  return html`<div ${root}>${
    opener === undefined ? "" : buttonMarkup({ label: opener, kind: "quiet", className: "xpui-drawer__opener", extra: { "aria-haspopup": "dialog", command: "show-modal", commandfor: id } })
  }<dialog ${panel}><div class="xpui-drawer__grip" aria-hidden="true"></div><form class="xpui-drawer__form" method="dialog"><div class="xpui-drawer__head"><h2 class="xpui-drawer__title" id="${id}-title">${title}</h2>${
    buttonMarkup({ label: close, kind: "quiet", size: "small", className: "xpui-drawer__close", extra: { "data-xpui-close": "", command: "close", commandfor: id } })
  }</div><div class="xpui-drawer__body">${body}</div>${
    main === undefined ? "" : html`<div class="xpui-drawer__why"><div><p class="xpui-drawer__wrong">${needsAttention()}<span></span></p></div></div><div class="xpui-drawer__foot">${buttonMarkup({ ...(typeof main === "string" ? { label: main } : main), className: "xpui-drawer__main", extra: { type: "submit" } })}</div>`
  }</form><p class="xpui-drawer__said" role="status"></p></dialog></div>`;
}

/** A name over whatever sets it, and a short line below that says what it means before it is chosen. */
export const rowMarkup = (name: string, control: Html, hint?: string): Html =>
  html`<div class="xpui-drawer__row"><span class="xpui-drawer__name">${name}</span>${control}${hint === undefined ? "" : html`<span class="xpui-drawer__hint">${hint}</span>`}</div>`;
