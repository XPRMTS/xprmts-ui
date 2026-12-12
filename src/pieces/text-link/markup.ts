import { attributes, html, type Html } from "../../core/index.ts";

export interface TextLinkMarkup {
  readonly words: string;
  readonly href: string;
  /** Whether it stays on this site or leaves it. It picks the arrow, and the words a screen reader adds. */
  readonly leads: "here" | "away";
}

/** Each is one stroke that starts where the line under the words ends, goes to the tip, and draws both sides of the head. */
const ARROWS = {
  here: "M0 16H15l-4-4 4 4-4 4",
  away: "M0 16H4L14 6H7h7v7",
} as const;

const SAID = { here: "on this site", away: "leaves this site" } as const;

/** It has no width and allows no line break: the arrow stays on the line of the last word. */
const JOINER = "\u2060";

/** `root` holds the attributes of the link itself. */
export function textLinkMarkup(root: Html, { words, href, leads }: TextLinkMarkup): Html {
  const path = attributes({ d: ARROWS[leads], pathLength: "1" });
  return html`<a ${root} ${attributes({ href })}><span class="xpui-text-link__words">${words}</span>${JOINER}<svg class="xpui-text-link__arrow" viewBox="0 0 16 16" aria-hidden="true"><path ${path}/><path ${path}/></svg><span class="xpui-text-link__where">, ${SAID[leads]}</span></a>`;
}
