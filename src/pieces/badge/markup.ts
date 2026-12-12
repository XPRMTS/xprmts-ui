import { attributes, html, type Html } from "../../core/index.ts";

export type Tone = "neutral" | "accent" | "done" | "trouble";

export interface BadgeState {
  readonly word: string;
  /** How far it has got, 0 to 1. Without it the badge is a fact, such as a version or a size, and is the word alone. */
  readonly share?: number;
  readonly tone?: Tone;
  /** The block stands cut open, because this one needs someone. */
  readonly open?: boolean;
}

export const badgeStates = {
  draft: { word: "Draft", share: 0.34 },
  review: { word: "In review", share: 0.67, tone: "accent" },
  ready: { word: "Ready", share: 1, tone: "done" },
  attention: { word: "Needs attention", share: 0.57, tone: "trouble", open: true },
  archived: { word: "Archived", share: 1 },
} as const satisfies Record<string, BadgeState>;

/**
 * One badge, in one of the states it can have. Name them all: it keeps the room of the longest word from the start, so nothing
 * around it moves when it changes. It needs a `xpui-badge` around it, which holds one or several.
 */
export function badgeMarkup<Name extends string>(state: NoInfer<Name>, states: Readonly<Record<Name, BadgeState>>): Html {
  const { share, tone = "neutral", open = false } = states[state];
  const words = Object.entries<BadgeState>(states).map(([name, { word, share = 1, tone = "neutral", open = false }]) => {
    const tells = { class: "xpui-badge__word", "data-xpui-state": name, "data-xpui-share": String(share), "data-xpui-tone": tone };
    return html`<span ${attributes({ ...tells, ...(open && { "data-xpui-open": "true" }), ...(name !== state && { "aria-hidden": "true" }) })}>${word}</span>`;
  });
  if (share === undefined) return html`<span class="xpui-badge__one"><span class="xpui-badge__words">${words}</span></span>`;
  const shows = attributes({ "data-xpui-tone": tone, ...(open && { "data-xpui-open": "true" }) });
  return html`<span class="xpui-badge__one" ${shows} style="--xpui-badge-share: ${share}"><span class="xpui-badge__block" aria-hidden="true"><span class="xpui-badge__rest xpui-cut__block"></span><span class="xpui-badge__share xpui-cut__slice"></span></span><span class="xpui-badge__words">${words}</span></span>`;
}
