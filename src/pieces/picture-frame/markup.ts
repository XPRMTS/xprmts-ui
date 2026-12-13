import { attributes, html, type Html } from "../../core/index.ts";

export interface Picture {
  readonly src: string;
  /** What is to be seen, for someone who can't see it. */
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly caption?: string;
  /** What it says in its place if it does not load. */
  readonly failed?: string;
}

export const pictureInside = ({ src, alt, width, height, caption, failed = "This picture did not load." }: Picture): Html =>
  html`<div class="xpui-picture-frame__place"><img class="xpui-picture-frame__picture" draggable="false" ${attributes({ src, alt, width: String(width), height: String(height), decoding: "async" })}><p class="xpui-picture-frame__failed">${failed}</p></div>${
    caption ? html`<figcaption class="xpui-picture-frame__caption">${caption}</figcaption>` : ""
  }`;
