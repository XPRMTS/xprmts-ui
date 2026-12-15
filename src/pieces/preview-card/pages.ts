import { html, type Html } from "../../core/index.ts";
import type { Preview } from "./piece.ts";

/** The example: what three pages about one walk show. All of it is drawn here, in plain shapes. */

const heights = [[0, 0.79], [0.05, 0.77], [0.1, 0.8], [0.17, 0.715], [0.22, 0.725], [0.29, 0.61], [0.335, 0.63], [0.4, 0.5], [0.44, 0.515], [0.5, 0.395], [0.53, 0.415], [0.565, 0.345], [0.61, 0.43], [0.65, 0.42], [0.71, 0.555], [0.76, 0.545], [0.82, 0.665], [0.87, 0.655], [0.93, 0.745], [1, 0.79]] as const;
const ridge = (points: string): Html => html`<path d="M0 100L${points}L100 100Z"/>`;

const days = [["Monday to Thursday", "9 am to 6 pm"], ["Friday", "9 am to 9 pm"], ["Saturday", "10 am to 9 pm"], ["Sunday", "10 am to 4 pm"]] as const;
const TODAY = 1;
const ROW = 0.135;
const ROWS = 0.425;

/** From 6 in the morning, hour by hour. */
const degrees = [48, 49, 51, 54, 57, 60, 62, 63, 63, 64, 63, 61, 58, 55, 53, 51];
const warmest = degrees.indexOf(Math.max(...degrees));
/** The bars end here, above their hours. */
const FOOT = 85;
const hours = [["9 am", 3], ["noon", 6], ["3 pm", 9], ["6 pm", 12]] as const;
const heightOf = (degree: number): number => 0.78 - ((degree - 48) / 16) * 0.36;

const head = (large: string, small: string): Html => html`<p class="xpui-preview-card__large">${large}</p><p class="xpui-preview-card__small">${small}</p>`;
/** Words along the foot, each under its place. */
const foot = (signs: readonly (readonly [sign: string, at: number])[], now = -1): Html =>
  html`<p class="xpui-preview-card__scale">${signs.map(([sign, at], i) => html`<span style="--xpui-preview-card-at: ${at.toFixed(4)}" ${i === now ? html`data-xpui-now` : ""}>${sign}</span>`)}</p>`;

/** How far down the height line is there, from 0 to 100. */
function lineAt(x: number): number {
  const i = Math.max(1, heights.findIndex(([to]) => to * 100 >= x));
  const [from, to] = [heights[i - 1]!, heights[i]!];
  return (from[1] + ((to[1] - from[1]) * (x / 100 - from[0])) / (to[0] - from[0])) * 100;
}
/** Pines on the lower slopes: where, and how tall. */
const trees = [[4, 11], [7.5, 15], [11, 10], [14.5, 13], [82, 10], [85.5, 14], [89, 17], [92.5, 12], [96, 15]] as const;
const pines = trees.map(([x, tall]) => `M${x - 1.9} ${(lineAt(x) + 4).toFixed(1)}L${x} ${(lineAt(x) - tall).toFixed(1)}L${x + 1.9} ${(lineAt(x) + 4).toFixed(1)}Z`).join("");

export const walk: readonly Preview[] = [
  {
    title: "Trail", href: "#trail", text: "5.2 miles, 1,050 feet up, about two and a half hours.",
    line: heights.map(([x, y]) => `${x} ${y}`).join(", "),
    ground: html`<svg class="xpui-preview-card__view" viewBox="0 0 312 188"><circle class="xpui-preview-card__moon" cx="262" cy="46" r="17"/></svg>
      <svg class="xpui-preview-card__view" viewBox="0 0 100 100" preserveAspectRatio="none">
        <g class="xpui-preview-card__far">${ridge("0 60L9 52L14 56L24 44L30 49L37 46L46 54L60 44L70 33L75 38L82 27L88 35L93 32L100 41")}</g>
        <g class="xpui-preview-card__mid">${ridge("0 70L8 64L18 70L30 56L38 60L50 52L62 56L74 45L80 50L90 42L100 52")}</g>
        <path class="xpui-preview-card__trees" d="${pines}"/>
      </svg>`,
    page: html`${head("5.2 miles", "1,050 ft up, about 2 h 30")}${foot([1, 2, 3, 4].map((mile) => [mile === 4 ? "4 mi" : `${mile}`, mile / 5.2] as const))}`,
  },
  {
    title: "Hours", href: "#hours", text: "Open until 9 pm today.",
    line: `0 ${ROWS + ROW * (TODAY + 1)}, 1 ${ROWS + ROW * (TODAY + 1)}`,
    page: html`${head("Open until 9 pm", "Last entry at 8 pm")}<div class="xpui-preview-card__days">${days.map(([day, hours], i) => html`<p ${i === TODAY ? html`data-xpui-today` : ""}><span>${day}</span><span>${hours}</span></p>`)}</div>`,
  },
  {
    title: "Weather", href: "#weather", text: "Up to 64 degrees, warmest at 3 pm.",
    line: degrees.flatMap((degree, i) => [i, i + 1].map((x) => `${x / degrees.length} ${heightOf(degree).toFixed(3)}`)).join(", "),
    shade: html`<svg class="xpui-preview-card__bars" viewBox="0 0 ${degrees.length} 100" preserveAspectRatio="none">
      <path class="xpui-preview-card__now" d="M${warmest} ${FOOT}V0h1V${FOOT}Z"/>
      ${degrees.slice(1).map((_, i) => html`<path class="xpui-preview-card__slit" d="M${i + 1} ${FOOT}V0"/>`)}</svg>`,
    page: html`${head("64°", "Warmest at 3 pm, no rain")}${foot(hours.map(([sign, hour]) => [sign, (hour + 0.5) / degrees.length] as const), 2)}`,
  },
];
