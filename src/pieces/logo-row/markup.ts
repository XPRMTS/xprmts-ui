import { attributes, html, type Html } from "../../core/index.ts";
import { MOST, sizeRow, weigh, type Mark } from "./weigh.ts";

/** A 3 or 6 digit hex color: it stands in a style attribute, so nothing else may. */
const HEX = /^#(?:[0-9a-f]{3}){1,2}$/i;
const colorOf = (value: string, name: string): string => {
  if (!HEX.test(value)) throw new Error(`logo-row: the color of ${name} is "${value}". Write it as #rrggbb`);
  return value;
};

/** One drawing of a mark, at its measured size. Its viewBox is its ink, so the place centers what is seen. */
const drawing = (className: string, d: string, box: { x: number; y: number; width: number; height: number }, width: number, height: number, says: Html | string = html`aria-hidden="true"`): Html =>
  html`<svg class="${className}" ${attributes({ viewBox: [box.x, box.y, box.width, box.height].map(round).join(" "), width: round(width), height: round(height), focusable: "false" })} ${says}><path ${attributes({ d })}/></svg>`;

const round = (value: number): string => String(Math.round(value * 100) / 100);

/**
 * The places of a logo row, each an `li`: the mark in one ink, and above it the same mark in its own color, cut off until the
 * hand is there. Every mark is weighed from its outline and sized so all look equally heavy (`weigh.ts`).
 */
export function logoPlaces(marks: readonly Mark[], most: { readonly width: number; readonly height: number } = MOST): Html {
  if (marks.length === 0) return html``;
  const sized = sizeRow(marks.map(({ d }) => weigh(d)), most);
  return html`${marks.map(({ name, light, dark, d, href }, i) => {
    const { box, width, height } = sized[i]!;
    const own = `--xpui-pair-light: ${colorOf(light, name)}; --xpui-pair-dark: ${colorOf(dark, name)}`;
    const ink =
      href === undefined
        ? drawing("xpui-logo-row__ink", d, box, width, height, html`role="img" ${attributes({ "aria-label": name })}`)
        : drawing("xpui-logo-row__ink", d, box, width, height);
    const mark =
      href === undefined
        ? html`<span class="xpui-logo-row__mark"><span class="xpui-logo-row__inks">${ink}</span></span>`
        : html`<a class="xpui-logo-row__mark" ${attributes({ href })}><span class="xpui-logo-row__inks">${ink}</span><span class="xpui-logo-row__name">${name}</span></a>`;
    return html`<li class="xpui-logo-row__place" data-xpui-pair ${attributes({ style: own })}>${mark}<span class="xpui-logo-row__print" aria-hidden="true">${drawing("xpui-logo-row__own", d, box, width, height, "")}</span></li>`;
  })}`;
}
