import { html, type Html } from "../../core/index.ts";

const icon = (drawing: Html): Html => html`<svg class="xpui-cursor-caption__icon" viewBox="0 0 16 16" aria-hidden="true">${drawing}</svg>`;

/** The tag, as it stands in the sample at rest: the same slice and plate the script draws beside the pointer. */
const rest = (word: string): Html =>
  html`<span class="xpui-cursor-caption__rest" aria-hidden="true"><span class="xpui-cursor-caption__slice"></span><span class="xpui-cursor-caption__plate"><span class="xpui-cursor-caption__word">${word}</span></span></span>`;

/**
 * The sample: four things that name what a press would do, as flat as drawings, and the tag at rest beside the first. They are
 * not controls and do nothing: they stand for the page's own, which name themselves with `data-xpui-caption`. A real pointer in
 * here brings the tag alive, and the one at rest goes while it is there.
 */
export function cursorCaptionMarkup(root: Html): Html {
  return html`<div ${root}>
  <span class="xpui-cursor-caption__picture" data-xpui-caption="View" role="img" aria-label="Picture">${rest("View")}</span>
  <span class="xpui-cursor-caption__thing" data-xpui-caption="Play" role="img" aria-label="Play">${icon(html`<path d="M5 3.5v9l7.5-4.5z"/>`)}</span>
  <span class="xpui-cursor-caption__thing" data-xpui-caption="Drag" role="img" aria-label="Drag handle">${icon(html`<circle cx="6" cy="4" r="1.2"/><circle cx="10" cy="4" r="1.2"/><circle cx="6" cy="8" r="1.2"/><circle cx="10" cy="8" r="1.2"/><circle cx="6" cy="12" r="1.2"/><circle cx="10" cy="12" r="1.2"/>`)}</span>
  <span class="xpui-cursor-caption__thing" data-xpui-caption="Close" role="img" aria-label="Close">${icon(html`<path d="M4 4l8 8M12 4l-8 8"/>`)}</span>
</div>`;
}
