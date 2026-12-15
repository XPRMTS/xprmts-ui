import { attributes, html, type Html } from "../../core/index.ts";
import { wordsIn, type ChartData, type Writing } from "../../behaviours/chart-base/data.ts";

export interface BarChart extends ChartData, Partial<Writing> {
  readonly title: string;
  /** What the names are, as the head of their column in the table: "Day". */
  readonly of: string;
  /** The series on top of each other, with the whole above them. */
  readonly stacked?: boolean;
  /** How the page writes its numbers, as in its own `lang`. */
  readonly language?: string;
}

/** `root` says how it is shown. What is written is the table: the script draws from it, and without one it is read as it is. */
export function barChartTag(root: Html, { title, of, names, short = names, series, unit = "", before = "", signed = false, stacked = false, language = "en" }: BarChart): Html {
  const words = wordsIn(language, { unit, before, signed });
  const says = attributes({ ...(unit && { "data-xpui-unit": unit }), ...(before && { "data-xpui-before": before }), ...(signed && { "data-xpui-signed": "true" }), ...(stacked && { "data-xpui-stacked": "true" }) });
  const cell = (value: number | null): Html => (value === null ? html`<td data-xpui-value=""></td>` : html`<td data-xpui-value="${value}">${words.full(value)}</td>`);
  return html`<figure ${root} ${says}>
  <table class="xpui-bar-chart__table">
    <caption>${title}</caption>
    <thead><tr><th scope="col">${of}</th>${series.map(({ name }) => html`<th scope="col">${name}</th>`)}</tr></thead>
    <tbody>
${names.map((name, i) => html`      <tr><th scope="row" data-xpui-short="${short[i] ?? name}">${name}</th>${series.map(({ values }) => cell(values[i] ?? null))}</tr>\n`)}    </tbody>
  </table>
</figure>`;
}
