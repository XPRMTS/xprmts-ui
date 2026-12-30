import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { rollingMarkup } from "../rolling-number/markup.ts";
import { shareOf } from "./share.ts";

/** What kind of news it is: something went wrong, something needs someone, good to know, or a thing is settled. */
export type AlertTone = "trouble" | "warning" | "notice" | "done";

export interface AlertMarkup {
  readonly title: string;
  /** One or two sentences: what it means, and what can be done. */
  readonly text?: string;
  /** The word of its button, such as "Resume". */
  readonly act?: string;
  /** What stands on its button while it is at work, and once that is done. */
  readonly acting?: string;
  readonly acted?: string;
  /** Words it will say later on. It has room for the longest of them from the start, so its size never changes. */
  readonly says?: readonly { readonly title: string; readonly text?: string }[];
  readonly tone?: AlertTone;
  /** Work that is counted: how much is ready, and of how many. The mark shows it. */
  readonly ready?: number;
  readonly of?: number;
  /** The answer beside the words, or under them in the full width. In a narrow place it is always under them. */
  readonly place?: "beside" | "below";
  /** Milliseconds until it closes by itself, once its work is done. 0 leaves it there. */
  readonly closesMs?: number;
  /** Not there yet: the page calls `show` when it is needed. */
  readonly hidden?: boolean;
  /** The level of its title among the headings of the page. */
  readonly level?: 2 | 3 | 4 | 5 | 6;
  /** CSS class supplied by the parent component. */
  readonly className?: string;
}

/** An alert inside another piece. It has no `data-xpui`: the piece around it mounts it, with `mountAlerts` from inside.ts. */
export function alertMarkup({ className, tone = "warning", place = "beside", closesMs, ...words }: AlertMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-alert" : `xpui-alert ${className}`,
    ...(tone !== "warning" && { "data-xpui-tone": tone }),
    ...(place !== "beside" && { "data-xpui-place": place }),
    ...(closesMs !== undefined && { "data-xpui-closes-ms": String(closesMs) }),
  });
  return alertTag(root, { tone, ...words });
}

/** Drawn on a grid of 16 and shown at twice that, so every edge is sharp. */
const signs: Readonly<Record<AlertTone, string>> = {
  trouble: "M4.4 2.9L8 6.5l3.6-3.6 1.5 1.5L9.5 8l3.6 3.6-1.5 1.5L8 9.5l-3.6 3.6-1.5-1.5L6.5 8 2.9 4.4z",
  warning: "M7 2.5v7h2v-7zM7 11.5v2h2v-2z",
  notice: "M7 2.5v2h2v-2zM5.5 6v2H7v3.5H5v2h6v-2H9V6z",
  done: "M4.4 7.2l2.2 2.2 5-5 1.5 1.5-6.5 6.5-3.7-3.7z",
};

/** More blades than this are thinner than the space between them. A longer count shares them. */
const MOST = 15;

const bladesOf = (many: number): Html[] => Array.from({ length: many }, (_, i) => html`<span class="xpui-alert__blade" style="--xpui-alert-i: ${((i + 0.5) / many).toFixed(3)}"></span>`);

/** Never seen and never read out: it only takes the room these words will need. */
const roomFor = ({ title, text }: { readonly title: string; readonly text?: string }): Html => html`<span class="xpui-alert__room" aria-hidden="true"><span class="xpui-alert__heading">${title}</span>${text === undefined ? "" : html`<span class="xpui-alert__more">${text}</span>`}</span>`;

export function alertTag(root: Html, { title, text, act, acting = "Working", acted = "Done", says = [], tone = "warning", ready = 0, of = 0, hidden = false, level = 3 }: Omit<AlertMarkup, "place" | "className" | "closesMs">): Html {
  const counts = of > 0;
  const red = tone === "trouble" ? html` data-xpui-accent="berry"` : "";
  const blades = bladesOf(counts ? Math.min(MOST, Math.max(1, of - 1)) : MOST);
  const figure = counts ? html`<span class="xpui-alert__count"${of > 99 ? html` data-xpui-long` : ""}>${rollingMarkup(String(ready))}</span>` : "";
  const drawn = (Object.keys(signs) as AlertTone[]).map((kind) => html`<span class="xpui-alert__sign" data-xpui-is="${kind}"><svg viewBox="0 0 16 16" fill="currentColor"><path d="${signs[kind]}"/></svg></span>`);
  /** Where the button stands under the words: what stands in its place while it can't be pressed. Only for the eye. */
  const plate = (words: string | Html): Html | string => (act === undefined ? "" : html`<span class="xpui-alert__plate">${words}</span>`);
  const mark = html`<div class="xpui-alert__mark xpui-alert__lit"${red}${counts ? html` data-xpui-form="strip" data-xpui-of="${String(of)}" style="--xpui-alert-pages:${String(Math.min(of, 40))}"` : ""} aria-hidden="true"><div class="xpui-alert__body"><span class="xpui-alert__glow xpui-alert__own"${red}></span><span class="xpui-alert__strip"><span class="xpui-alert__missing">${blades}</span>${counts ? html`<span class="xpui-alert__ready xpui-alert__own"${red}>${blades}</span>` : ""}<span class="xpui-alert__block"></span><span class="xpui-alert__signs xpui-alert__own"${red}>${drawn}</span></span><span class="xpui-alert__stand">${plate(acting)}</span>${figure}</div></div>`;
  const words = html`<div class="xpui-alert__words xpui-alert__lit"><h${level} class="xpui-alert__title" id="xpui-alert-title">${title}</h${level}>${text === undefined ? "" : html`<p class="xpui-alert__text" id="xpui-alert-text">${text}</p>`}${says.map(roomFor)}</div>`;
  const answer = act === undefined ? "" : html`<div class="xpui-alert__answer">${buttonMarkup({ label: act, className: "xpui-alert__act" })}</div>`;
  return html`<section ${root} aria-labelledby="xpui-alert-title"${hidden ? html` hidden` : ""}><div class="xpui-alert__panel xpui-corner"${counts ? html` style="--xpui-alert-at: ${shareOf(ready, of).toFixed(4)}"` : ""}><span class="xpui-alert__around xpui-alert__lit"${red} aria-hidden="true"><span class="xpui-alert__halo"></span></span><div class="xpui-alert__face"><span class="xpui-alert__surface xpui-alert__own"${red} aria-hidden="true"></span><span class="xpui-alert__cover xpui-alert__own"${red} aria-hidden="true"><span class="xpui-alert__signs">${drawn}</span>${plate(html`<svg viewBox="0 0 16 16" fill="currentColor"><path d="${signs.done}"/></svg>${acted}`)}</span><div class="xpui-alert__inner"><div class="xpui-alert__message">${mark}${words}</div>${answer}</div></div></div></section>`;
}
