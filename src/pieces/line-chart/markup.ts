import { attributes, html, type Html } from "../../core/index.ts";
import { wordsIn, type ChartData, type Writing } from "../../behaviours/chart-base/data.ts";

export interface LineChart extends ChartData, Partial<Writing> {
  readonly title: string;
  /** What the names are, as the head of their column in the table: "Month". */
  readonly of: string;
  /** The area under the line, in one piece. It starts at zero. */
  readonly filled?: boolean;
  /** How the page writes its numbers, as in its own `lang`. */
  readonly language?: string;
}

/** `root` says how it is shown. What is written is the table: the script draws from it, and without one it is read as it is. */
export function lineChartTag(root: Html, { title, of, names, short = names, series, unit = "", before = "", signed = false, filled = false, language = "en" }: LineChart): Html {
  const words = wordsIn(language, { unit, before, signed });
  const says = attributes({ ...(unit && { "data-xpui-unit": unit }), ...(before && { "data-xpui-before": before }), ...(signed && { "data-xpui-signed": "true" }), ...(filled && { "data-xpui-filled": "true" }) });
  const cell = (value: number | null): Html => (value === null ? html`<td data-xpui-value=""></td>` : html`<td data-xpui-value="${value}">${words.full(value)}</td>`);
  return html`<figure ${root} ${says}>
  <table class="xpui-line-chart__table">
    <caption>${title}</caption>
    <thead><tr><th scope="col">${of}</th>${series.map(({ name }) => html`<th scope="col">${name}</th>`)}</tr></thead>
    <tbody>
${names.map((name, i) => html`      <tr><th scope="row" data-xpui-short="${short[i] ?? name}">${name}</th>${series.map(({ values }) => cell(values[i] ?? null))}</tr>\n`)}    </tbody>
  </table>
</figure>`;
}
