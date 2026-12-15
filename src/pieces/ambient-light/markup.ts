import { attributes, html, type Html } from "../../core/index.ts";

/** A work for the light to come from: a picture and the name that is written in its color. */
export interface Work {
  readonly src: string;
  /** What is to be seen, for someone who can't see it. */
  readonly alt: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

/** The two lights that cross when the work changes. They say nothing and take no pointer. */
export const glows = (): Html =>
  html`<span class="xpui-ambient-light__glow" data-xpui-pair aria-hidden="true"></span><span class="xpui-ambient-light__glow" data-xpui-pair aria-hidden="true"></span>`;

/**
 * The work, marked as the one the light is read from, and its name. On the start page card the second work waits on the
 * picture and its name, for the one change a pointer makes.
 */
export function workInside({ src, alt, name, width, height }: Work, other?: Work): Html {
  const picture = attributes({
    src,
    alt,
    width: String(width),
    height: String(height),
    decoding: "async",
    ...(other && { "data-xpui-ambient-other-src": other.src, "data-xpui-ambient-other-alt": other.alt }),
  });
  const named = other ? attributes({ "data-xpui-ambient-other-name": other.name }) : "";
  return html`<figure class="xpui-ambient-light__work"><img class="xpui-ambient-light__picture" data-xpui-ambient-source draggable="false" ${picture}><figcaption class="xpui-ambient-light__name" ${named}>${name}</figcaption></figure>`;
}
