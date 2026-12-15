import { html, type Html } from "../../core/index.ts";

/**
 * One cell: a small working piece of the feature, its name and one line. `show` is written as its LAST frame, the still: that is
 * what a page without a script shows, what every cell shows at rest, and where a run ends. Inside it:
 * - `data-xpui-at="0.4"` on a part: it comes in at that share of the run, behind a straight edge from its start side
 *   (`data-xpui-from="below"`: from its foot, as a bar grows).
 * - `data-xpui-types="0.1 0.5"` on an element with plain text: it is typed letter by letter between those two shares.
 */
export interface FeatureCell {
  readonly title: string;
  readonly text: string;
  readonly show: Html;
}

const tick = html`<svg class="xpui-feature-grid__tick" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5l2.6 2.5L10 3.5"/></svg>`;
const bar = (height: number, at: number): Html =>
  html`<span class="xpui-feature-grid__bar" style="--xpui-feature-grid-h: ${height}" data-xpui-at="${at}" data-xpui-from="below"></span>`;

/** Our own made-up notes tool: no real names, firms or prices. */
export const samples: readonly FeatureCell[] = [
  {
    title: "Saves as you type",
    text: "Every word is kept.",
    show: html`<p class="xpui-feature-grid__line" data-xpui-types="0.04 0.72">Call the printer at 3\u00a0pm.</p>
<p class="xpui-feature-grid__note" data-xpui-at="0.84">${tick}Saved</p>`,
  },
  {
    title: "Finds in one key",
    text: "A result per letter.",
    show: html`<p class="xpui-feature-grid__field"><span data-xpui-types="0.06 0.36">pri</span></p>
<ul class="xpui-feature-grid__rows">
<li data-xpui-at="0.46"><b>Pri</b>nt order</li>
<li data-xpui-at="0.62"><b>Pri</b>ce list</li>
</ul>`,
  },
  {
    title: "Shares with a link",
    text: "No account to read.",
    show: html`<p class="xpui-feature-grid__link" data-xpui-types="0.04 0.5">notes.example/k4x9</p>
<p class="xpui-feature-grid__readers"><span class="xpui-feature-grid__dot" data-xpui-at="0.58"></span><span class="xpui-feature-grid__dot" data-xpui-at="0.66"></span><span class="xpui-feature-grid__dot" data-xpui-at="0.74"></span><span data-xpui-at="0.82">3 can read</span></p>`,
  },
  {
    title: "Plans the week",
    text: "Busy days stand out.",
    show: html`<p class="xpui-feature-grid__bars">${[0.3, 0.7, 0.45, 1, 0.55, 0.15, 0.08].map((height, i) => bar(height, 0.08 + i * 0.1))}</p>
<p class="xpui-feature-grid__days"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></p>`,
  },
  {
    title: "Keeps every version",
    text: "Go back to any one.",
    show: html`<ul class="xpui-feature-grid__rows xpui-feature-grid__versions">
<li data-xpui-at="0.1"><span>Now</span><span>You</span></li>
<li data-xpui-at="0.35"><span>10:40 am</span><span>Draft</span></li>
<li data-xpui-at="0.6"><span>12/18/2026</span><span>First</span></li>
</ul>`,
  },
  {
    title: "Reminds you on time",
    text: "A nudge in good time.",
    show: html`<p class="xpui-feature-grid__time" data-xpui-at="0.1">2:45\u00a0pm</p>
<p class="xpui-feature-grid__line" data-xpui-types="0.3 0.86">Call the printer in 15\u00a0min.</p>`,
  },
];

/** The cells, each as a list item. `level` is the heading level of their names. */
export const gridInside = (cells: readonly FeatureCell[], level: 2 | 3 | 4 = 3): Html =>
  html`<ul class="xpui-feature-grid__cells" role="list">${cells.map(
    ({ title, text, show }) => html`<li class="xpui-feature-grid__cell"><div class="xpui-feature-grid__face xpui-cut__block"><div class="xpui-feature-grid__show" aria-hidden="true">${show}</div><h${level} class="xpui-feature-grid__title">${title}</h${level}><p class="xpui-feature-grid__text">${text}</p></div></li>`,
  )}</ul>`;
