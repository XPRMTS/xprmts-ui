import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

export type Tone = "neutral" | "accent" | "done" | "trouble";

export interface BadgeState {
  readonly word: string;
  /** How far it has got, 0 to 1. Without it the badge is a fact, such as a version or a size, and is the word alone. */
  readonly share?: number;
  readonly tone?: Tone;
  /** This one needs someone: the sign for it stands in place of the block, and `share` says nothing. */
  readonly sign?: boolean;
}

/** Where the cut stands when it becomes the mark of the sign, which is 2 wide in the middle of 16. */
const MARK = 7 / 16;
const shareOf = ({ share, sign }: BadgeState): number | undefined => (sign ? MARK : share);

/** Five to take as they are, or with a word of your own: `{ ...badgeStates.done, word: "Published" }`. */
export const badgeStates = {
  waiting: { word: "Queued", share: 0.34 },
  working: { word: "Building", share: 0.67, tone: "accent" },
  done: { word: "Live", share: 1, tone: "done" },
  attention: { word: "Needs attention", tone: "trouble", sign: true },
  past: { word: "Archived", share: 1 },
} as const satisfies Record<string, BadgeState>;

/**
 * One badge, in one of the states it can have. Name them all: it keeps the room of the longest word from the start, so nothing
 * around it moves when it changes. It needs a `xpui-badge` around it, which holds one or several.
 */
export function badgeMarkup<Name extends string>(state: NoInfer<Name>, states: Readonly<Record<Name, BadgeState>>): Html {
  const { tone = "neutral", sign = false }: BadgeState = states[state];
  const share = shareOf(states[state]);
  const all = Object.entries<BadgeState>(states);
  const words = all.map(([name, its]) => {
    const { word, tone = "neutral", sign = false } = its;
    const tells = { class: "xpui-badge__word", "data-xpui-state": name, "data-xpui-share": String(shareOf(its) ?? 1), "data-xpui-tone": tone };
    return html`<span ${attributes({ ...tells, ...(sign && { "data-xpui-sign": "true" }), ...(name !== state && { "aria-hidden": "true" }) })}>${word}</span>`;
  });
  if (share === undefined) return html`<span class="xpui-badge__one"><span class="xpui-badge__words">${words}</span></span>`;
  const shows = attributes({ "data-xpui-tone": tone, ...(sign && { "data-xpui-sign": "true" }) });
  return html`<span class="xpui-badge__one" ${shows} style="--xpui-badge-share: ${share}"><span class="xpui-badge__block" aria-hidden="true"><span class="xpui-badge__rest xpui-cut__block"></span><span class="xpui-badge__share xpui-cut__slice"></span>${all.some(([, { sign }]) => sign) ? html`<span class="xpui-badge__sign">${needsAttention()}</span>` : ""}</span><span class="xpui-badge__words">${words}</span></span>`;
}
