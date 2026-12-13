import { html, type Html } from "../../core/index.ts";

export interface SectionTitleMarkup {
  readonly title: string;
  /** The heading's address, and what the number links to. Unique on the page. */
  readonly id: string;
  /** The page's own number for the section, as it writes it ("02", "B", "4.1"). Left out, the rule stands alone. */
  readonly number?: string;
  /** One sentence under the title. */
  readonly lead?: string;
  readonly level?: 2 | 3 | 4;
}

/**
 * Whole as it is: the module only hides it while it waits below the screen, and lifts it once. What moves is the words in their
 * own span: the heading's box, which a link to its address aims at, never moves. The number's name begins with what is seen.
 */
export const sectionTitleInside = ({ title, id, number, lead, level = 2 }: SectionTitleMarkup): Html =>
  html`${number ? html`<a class="xpui-section-title__number" href="${`#${id}`}" aria-label="${`${number}, link to this section: ${title}`}">${number}</a>` : ""}<span class="xpui-section-title__rule"></span><div class="xpui-section-title__words"><h${level} class="xpui-section-title__title" id="${id}"><span class="xpui-section-title__text">${title}</span></h${level}></div>${
    lead ? html`<p class="xpui-section-title__lead">${lead}</p>` : ""
  }`;
