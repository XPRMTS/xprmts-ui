import { attributes, html, type Html } from "../../core/index.ts";

export interface TextLinkMarkup {
  readonly words: string | Html;
  readonly href: string;
  /** Whether it stays on this site or leaves it. It picks the arrow, and the words a screen reader adds. */
  readonly leads: "here" | "away";
}

/** 14 wide, 15 high, both with their middle in the middle of that. */
const ARROWS = {
  here: "M0 7.5h12M7.2 2.2l5.3 5.3-5.3 5.3",
  away: "M2.5 12 11.5 3M4.3 3h7.2v7.2",
} as const;

/**
 * `root` holds the attributes of the link itself. The character before the arrow is a word joiner: it has no width and allows
 * no line break, so the arrow stays with the last word. It is written by name, for pages that do not say they are UTF-8.
 */
export function textLinkMarkup(root: Html, { words, href, leads }: TextLinkMarkup): Html {
  return html`<a ${root} ${attributes({ href })}><span class="xpui-text-link__words">${words}</span><span class="xpui-text-link__end" aria-hidden="true">&NoBreak;<svg class="xpui-text-link__arrow" viewBox="0 0 14 15"><path d="${ARROWS[leads]}"/></svg></span>${leads === "away" ? html`<span class="xpui-text-link__where">, leaves this site</span>` : ""}</a>`;
}
