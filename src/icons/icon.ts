import { html, type Html } from "../core/html.ts";
import type { Drawing } from "./drawings.ts";

export interface IconOptions {
  /**
   * What the icon says when it stands alone, such as on a button with no words: "Close", "Search". Without it the icon is
   * hidden from a screen reader, because the words beside it say it already.
   */
  readonly label?: string;
  /** Its width and height in px, for a page without the stylesheet: 16 by default. Phosphor Bold, drawn on a 256 grid; checked at 16, 20 and 24px. */
  readonly size?: number;
  /** One more class, for a piece that places it: `xpui-button__icon`. */
  readonly className?: string;
  /** `false` keeps an arrow pointing where it points on a page written from the right too, for a way on a map or a screen. */
  readonly mirrors?: boolean;
}

/**
 * One icon as inline SVG: `icon(search)`, or `icon(close, { label: "Close" })`. A filled shape in `currentColor`, so a page
 * without the stylesheet draws it the same. The stylesheet (`xpui-icon-set.css`) mirrors the arrows on a page written from the right.
 */
export function icon({ name, d, ...drawing }: Drawing, { label, size = 16, className, mirrors = "mirrors" in drawing }: IconOptions = {}): Html {
  if (label !== undefined && label.trim() === "") throw new Error(`icon ${name}: a label says what the icon does; leave it out where the words beside it say so`);
  if (!(size > 0 && Number.isFinite(size))) throw new Error(`icon ${name}: size is a number of px above 0, not ${size}`);
  const named = label === undefined ? html`aria-hidden="true"` : html`role="img" aria-label="${label}"`;
  return html`<svg class="${className === undefined ? "xpui-icon" : `xpui-icon ${className}`}" viewBox="0 0 256 256" width="${size}" height="${size}" fill="currentColor" data-xpui-icon="${name}" ${mirrors ? html`data-xpui-mirrors` : ""} ${named}><path d="${d}"/></svg>`;
}
