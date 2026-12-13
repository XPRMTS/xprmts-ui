import { attributes, html, type Html } from "../../core/index.ts";
import { cardMarkup, type CardAsLink, type CardLine } from "../card/markup.ts";

export interface Article {
  readonly date: string;
  readonly title: string;
  readonly text: string;
  readonly href: string;
  readonly picture?: CardLine;
}

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

function usDate(date: string): string {
  // Round-trip the day in UTC so February 30 can't turn into a day in March.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith("0000") || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Invalid article date: ${date}`);
  }
  const [year, month, day] = date.split("-");
  return `${months[Number(month) - 1]} ${Number(day)}, ${year}`;
}

interface Options {
  readonly compact?: boolean;
  readonly level?: CardAsLink["level"];
}

export function articlesMarkup(articles: readonly Article[], { compact = false, level = 3 }: Options = {}): Html {
  if (!articles.length) return html``;
  const newest = articles.toSorted((a, b) => a.date === b.date ? 0 : a.date > b.date ? -1 : 1);
  return html`<ol class="xpui-article-grid__list" role="list"${compact ? html` data-compact` : ""}>${newest.map(
    ({ date, title, text, href, picture }, i) => {
      const step = i === 0 ? 1 : compact || i > 2 ? 3 : 2;
      const dateline = html`<p class="xpui-article-grid__dateline"><time datetime="${date}">${usDate(date)}</time><span class="xpui-article-grid__slice" aria-hidden="true"></span></p>`;
      // compact: the lead keeps its picture and its headline, and a brief is the dateline and one linked title
      if (compact && step === 3) {
        return html`<li class="xpui-article-grid__item" data-step="3">
${dateline}
<h${level} class="xpui-card__title xpui-article-grid__brief"><a class="xpui-card__link xpui-article-grid__link" draggable="false" ${attributes({ href })}>${title}</a></h${level}>
</li>`;
      }
      return html`<li class="xpui-article-grid__item" data-step="${step}">
${dateline}
${cardMarkup({ title, ...(!compact && { text }), link: { href, label: "Read the article" }, level, ...(step === 1 && picture && { picture }) })}
</li>`;
    },
  )}</ol>`;
}

export const samples: readonly Article[] = [
  {
    date: "2026-12-10", title: "Paper that keeps its color for a hundred years", href: "/journal/paper-that-keeps-its-color",
    text: "What we look for in a sheet before it goes on the press, and the two tests every new batch has to pass.",
    picture: {
      points: "0,64* 14,40 27,46* 42,70 55,58* 70,30 84,24* 100,36", behind: "area",
      says: "The article, section by section",
      stops: [
        { name: "The fiber", note: "3 min" }, { name: "In the light", note: "4 min" },
        { name: "In the water", note: "3 min" }, { name: "What we buy", note: "2 min" },
      ],
    },
  },
  { date: "2026-12-03", title: "Packing a print so it arrives flat", href: "/journal/packing-a-print-flat",
    text: "Two boards, one sleeve and no tape on the paper." },
  { date: "2026-11-24", title: "A day at the press, hour by hour", href: "/journal/a-day-at-the-press",
    text: "From the first proof at 8 am to the last sheet on the rack." },
  { date: "2026-11-12", title: "How wide a frame should be", href: "/journal/how-wide-a-frame",
    text: "A rule of thumb for mats and moldings." },
  { date: "2026-11-02", title: "Why the first print of a run is never sold", href: "/journal/the-first-print",
    text: "It is the one we mark up and keep." },
  { date: "2026-10-21", title: "Hanging a print at eye level", href: "/journal/eye-level",
    text: "57 inches to the center works in most rooms." },
];
