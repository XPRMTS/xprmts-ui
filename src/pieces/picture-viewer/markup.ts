import { attributes, html, type Html } from "../../core/index.ts";

export interface Picture {
  readonly src: string;
  /** Its own size, in any unit: only the shape counts. */
  readonly width: number;
  readonly height: number;
  /** Stands under the large picture. */
  readonly title: string;
  /** What is to be seen on it. */
  readonly alt: string;
  /** The picture's own file. Without a script a press opens it. */
  readonly href?: string;
  /** Anything else for the img: `srcset`, `sizes`, `loading`. */
  readonly extra?: Readonly<Record<string, string>>;
}

export interface Words {
  /** The window's name for a screen reader. */
  readonly name?: string;
  readonly close?: string;
  readonly previous?: string;
  readonly next?: string;
  readonly count?: (at: number, all: number) => string;
}

/** The place of one picture on the page. It can stand anywhere inside the viewer, also in a text. */
export function placeMarkup({ src, width, height, title, alt, href, extra }: Picture): Html {
  const own = attributes({
    class: "xpui-picture-viewer__place",
    style: `--xpui-picture-viewer-ratio: ${width} / ${height}`,
    "aria-label": `${title}. ${alt}`,
    "aria-haspopup": "dialog",
    "data-xpui-title": title,
    ...(href === undefined ? { type: "button" } : { href }),
  });
  const picture = html`<span class="xpui-picture-viewer__picture"><img ${attributes({ class: "xpui-picture-viewer__image", src, width: String(width), height: String(height), alt, draggable: "false", ...extra })}></span>`;
  return href === undefined ? html`<button ${own}>${picture}</button>` : html`<a ${own}>${picture}</a>`;
}

/**
 * Columns of one height, whatever shape the pictures have: none is cut, and none is stretched. One picture in each column makes
 * a row of them.
 */
export function wallMarkup(columns: readonly (readonly Picture[])[]): Html {
  const most = Math.max(...columns.map(({ length }) => length));
  return html`<div class="xpui-picture-viewer__wall">${columns.map((column) => {
    const tall = column.reduce((sum, { width, height }) => sum + height / width, 0); // with a width of 1
    return html`<div class="xpui-picture-viewer__column" style="--xpui-picture-viewer-share: ${(100 / tall).toFixed(4)}; --xpui-picture-viewer-more: ${most - column.length}">${column.map(placeMarkup)}</div>`;
  })}</div>`;
}

const arrow = (way: string): Html => html`<svg class="xpui-picture-viewer__arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="${way}"/></svg>`;

/** `places` holds what is on the page, with the places in the order of `all`. */
export function viewerInside(places: Html, all: readonly Picture[], { name = "Pictures", close = "Put back", previous = "Previous picture", next = "Next picture", count = (at, of) => `${at} of ${of}` }: Words = {}): Html {
  return html`${places}
  <dialog class="xpui-picture-viewer__window" aria-label="${name}">
    <div class="xpui-picture-viewer__above"></div>
    <div class="xpui-picture-viewer__below"></div>
    <button class="xpui-picture-viewer__stage" type="button" aria-pressed="false" autofocus></button>
    <div class="xpui-picture-viewer__foot">
      <div class="xpui-picture-viewer__titles">${all.map(({ title }) => html`<p class="xpui-picture-viewer__title">${title}</p>`)}</div>
      <div class="xpui-picture-viewer__controls">${all.length < 2 ? "" : html`
        <div class="xpui-picture-viewer__counts">${all.map((_, i) => html`<span class="xpui-picture-viewer__count">${count(i + 1, all.length)}</span>`)}</div>
        <button class="xpui-picture-viewer__button xpui-picture-viewer__previous" type="button" aria-label="${previous}">${arrow("M12.5 4L6.5 10L12.5 16")}</button>
        <button class="xpui-picture-viewer__button xpui-picture-viewer__next" type="button" aria-label="${next}">${arrow("M7.5 4L13.5 10L7.5 16")}</button>`}
        <button class="xpui-picture-viewer__button xpui-picture-viewer__close" type="button"><span class="xpui-picture-viewer__sign" aria-hidden="true"></span>${close}</button>
      </div>
    </div>
    <p class="xpui-picture-viewer__said" role="status"></p>
  </dialog>`;
}
