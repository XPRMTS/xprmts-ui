import { attributes, html, type Html } from "../../core/index.ts";

export type BadgeKind = "plain" | "solid" | "live" | "draft" | "archived";

/** One tag. It needs a `xpui-badge` around it, which may hold one or several. */
export const tagMarkup = (word: string, kind: BadgeKind = "plain"): Html =>
  html`<span ${attributes({ class: "xpui-badge__tag", ...(kind !== "plain" && { "data-xpui-kind": kind }) })}>${word}</span>`;
