import { html, type Html } from "../../core/index.ts";

/** One text style: its class is `xpui-type-<id>`. `sample` is the line the catalog sets in it. */
export interface TypeStyle {
  readonly id: string;
  readonly name: string;
  readonly sample: string;
}

/** Every style, in the order a page meets them. The stylesheet, the catalog and the tests all read this one list. */
export const typeStyles: readonly TypeStyle[] = [
  { id: "display", name: "Display", sample: "Say it plainly" },
  { id: "h1", name: "Heading 1", sample: "Type that reads" },
  { id: "h2", name: "Heading 2", sample: "Headings step down" },
  { id: "h3", name: "Heading 3", sample: "Each step is smaller" },
  { id: "h4", name: "Heading 4", sample: "The smallest heading" },
  { id: "lead", name: "Lead", sample: "A lead opens a page and says in a sentence or two what it is about." },
  { id: "body", name: "Body", sample: "Body text carries most of what a page says. It is set at a size and a line length that stay easy to read for as long as it runs." },
  { id: "small", name: "Small", sample: "Small text holds notes and terms that sit beside the main text." },
  { id: "caption", name: "Caption", sample: "A caption names what a picture shows." },
  { id: "label", name: "Label", sample: "Section label" },
  { id: "figures", name: "Figures", sample: "0123456789" },
  { id: "code", name: "Code", sample: "var(--xpui-font-mono)" },
  { id: "quote", name: "Quote", sample: "An open gap means there is more than one thing here." },
];

export const typeClass = (id: string): string => `xpui-type-${id}`;

/** What stands in a row of the catalog, set in its own style. A heading level is the page's business, so none of these is one. */
function sampleOf({ id, sample }: TypeStyle): Html {
  const cls = typeClass(id);
  switch (id) {
    case "figures":
      return html`<p class="xpui-type-styles__figures"><span class="${cls}">${sample}</span><span class="${cls}" data-xpui-size="large">1,284.50</span></p>`;
    case "code":
      return html`<p class="xpui-type-body">Set in <code class="${cls}">${sample}</code>, inline.</p><pre class="${cls}">font-family: var(--xpui-font-sans);\nfont-size: var(--xpui-body-size);</pre>`;
    case "quote":
      return html`<blockquote class="${cls}"><p>${sample}</p><footer class="${cls}__by">The house rule</footer></blockquote>`;
    default:
      return html`<p class="${cls}">${sample}</p>`;
  }
}

/** The catalog: every style under its name and its class. */
export const catalogInside = (): Html =>
  html`${typeStyles.map(
    (style) =>
      html`<div class="xpui-type-styles__row"><p class="xpui-type-styles__name"><span class="xpui-type-label">${style.name}</span><code class="xpui-type-code">${typeClass(style.id)}</code></p>${sampleOf(style)}</div>`,
  )}`;

/** The start-page card: a heading, a line of body and a figure, all real. The figure is the number of styles in this piece. */
export const specimenInside = (): Html =>
  html`<h2 class="xpui-type-h1">Say it plainly</h2><p class="xpui-type-body">Every line on the page is set from the same few styles, so they sit together.</p><p class="xpui-type-styles__reading"><span class="xpui-type-figures" data-xpui-size="large">${typeStyles.length}</span><span class="xpui-type-label">Text styles</span></p>`;
