import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface Work {
  readonly title: string;
  /** The picture's own size, in any unit: only its shape counts. */
  readonly width: number;
  readonly height: number;
  /** The picture: an `img`, an `svg`, or anything else that fills its box. It needs no words of its own, the title is read. */
  readonly work: Html;
  /** Where the picture leads. */
  readonly href?: string;
}

export interface Words {
  /** What the row is, for a screen reader. */
  readonly label: string;
  readonly back?: string;
  readonly next?: string;
  /** What the two say where it doesn't go on. */
  readonly first?: string;
  readonly last?: string;
  /** In place of the row while there is nothing in it. */
  readonly none?: string;
  /** "2 of 8" */
  readonly count?: (at: number, of: number) => string;
}

/** Every picture covers about the same area, as they are hung in a room: this share of a square that is as high as the row. */
const AREA = 0.7;
const WIDEST = 1.2;

/** How high a picture of that shape stands, as a share of the row. */
const heightOf = (shape: number): number => Math.min(1, Math.sqrt(AREA / shape), WIDEST / shape);

/** What stands inside the root. */
export function carouselInside(works: readonly Work[], words: Words): Html {
  const { label, back = "Back", next = "Next", first = "First", last = "Last", none = "Nothing here yet", count = (at, of) => `${at} of ${of}` } = words;
  if (works.length === 0) return html`<p class="xpui-carousel__none">${none}</p>`;
  // it opens on the first one, so Back says from the start that it doesn't go on, and nothing has to change while the page loads
  return html`<div class="xpui-carousel__room">
      <div class="xpui-carousel__scroller" ${attributes({ role: "group", "aria-roledescription": "carousel", "aria-label": label, tabindex: "0" })}><ul class="xpui-carousel__row" role="list">
        ${works.map(({ title, width, height, work, href }, i) => {
          const shape = width / height;
          const picture = html`<span class="xpui-carousel__work">${work}</span>`;
          const place = count(i + 1, works.length);
          // a linked picture is read once, as its link: the caption under it says the same and is left out
          return html`<li class="xpui-carousel__item" style="--xpui-carousel-shape: ${shape.toFixed(4)}; --xpui-carousel-high: ${heightOf(shape).toFixed(4)}"><figure class="xpui-carousel__figure">${
            href === undefined ? picture : html`<a ${attributes({ class: "xpui-carousel__link", href, "aria-label": `${title}, ${place}`, draggable: "false" })}>${picture}</a>`
          }<figcaption ${attributes({ class: "xpui-carousel__caption", ...(href !== undefined && { "aria-hidden": "true" }) })}><span class="xpui-carousel__title">${title}</span> <span class="xpui-carousel__count">${place}</span></figcaption></figure></li>`;
        })}
      </ul></div>
      <div class="xpui-carousel__small" aria-hidden="true"></div>
      <div class="xpui-carousel__ring" aria-hidden="true"></div>
    </div>
    <div class="xpui-carousel__foot">
      ${buttonMarkup({ label: back, resting: first, kind: "quiet", state: "resting", className: "xpui-carousel__back" })}
      <div class="xpui-carousel__words" aria-hidden="true"></div>
      ${buttonMarkup({ label: next, resting: last, kind: "quiet", ...(works.length === 1 && { state: "resting" as const }), className: "xpui-carousel__next" })}
    </div>`;
}
