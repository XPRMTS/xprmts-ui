import { attributes, html, type Html } from "../../core/index.ts";
import { fill } from "./addresses.ts";
import { bladeOf, clamp, fewOf, firstOn, MOST } from "./blades.ts";
import { defaults } from "./pagination.ts";

export interface PageLinks {
  readonly page: number;
  readonly pages: number;
  /** The address of a page, with {page} where its number goes. */
  readonly href?: string;
  /** One column of words under a row of the full width, or arrows beside a short one. */
  readonly layout?: "compact" | "wide" | "large";
}

export interface NamedLinks {
  readonly names: readonly { readonly label: string; readonly href: string }[];
  /** Which one you are on, from 1. */
  readonly page: number;
}

interface Around {
  /** The name of the row, for a screen reader. */
  readonly label?: string;
  /** A class of the piece around it. */
  readonly className?: string;
}

/** A row inside another piece or on a page of your own. The piece around it mounts it: see inside.ts. */
export function paginationMarkup({ label = "Pages", className, ...row }: Around & (PageLinks | NamedLinks)): Html {
  const isNamed = "names" in row;
  const root = attributes({
    class: className === undefined ? "xpui-pagination" : `xpui-pagination ${className}`,
    ...(isNamed ? { "data-xpui-says": "names" } : { "data-xpui-pages": String(row.pages) }),
    ...(!isNamed && row.layout && row.layout !== "compact" && { "data-xpui-layout": row.layout }),
    ...(!isNamed && row.href !== undefined && { "data-xpui-href": row.href }),
  });
  return isNamed ? namesTag(root, label, row) : pagesTag(root, label, row);
}

const blade = (words: string | number, record: Readonly<Record<string, string>>, isHere: boolean): Html =>
  html`<li><a class="xpui-pagination__blade" ${attributes({ ...record, ...(isHere && { "aria-current": "page" }), draggable: "false" })}><span class="xpui-pagination__word">${words}</span></a></li>`;

/** Says where you are once you have gone there. Outside the set, which the names can be swiped in. */
const status = html`<span class="xpui-pagination__said" role="status"></span>`;

export function namesTag(root: Html, label: string, { names, page }: NamedLinks): Html {
  const here = clamp(page, 1, names.length) - 1;
  return html`<nav ${root} aria-label="${label}"><div class="xpui-pagination__set">
  <ol class="xpui-pagination__strip">${names.map((name, i) => blade(name.label, { href: name.href }, i === here))}</ol>
</div>${status}</nav>`;
}

const step = (to: number, pages: number, href: string, rel: "prev" | "next", name: string, word: string, path: string): Html => {
  const isEnd = to < 1 || to > pages;
  const link = attributes({ rel, role: "link", "aria-label": name, "aria-disabled": String(isEnd), ...(!isEnd && { href: fill(href, to, pages) }) });
  return html`<a class="xpui-pagination__step" ${link}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg><span class="xpui-pagination__go">${word}</span></a>`;
};

export function pagesTag(root: Html, label: string, { page: asked, pages, href = "?page={page}" }: PageLinks): Html {
  const page = clamp(asked, 1, pages);
  const count = Math.min(pages, MOST);
  const here = bladeOf(page, pages, count);
  const blades = Array.from({ length: count }, (_, i) => {
    const its = i === here ? page : firstOn(i, pages, count);
    return blade(its, { href: fill(href, its, pages), "aria-label": fill(defaults.name, its, pages) }, i === here);
  });
  const few = fewOf(pages);
  // the stylesheet works out the row from these two: how many blades, and how many figures the longest number has
  return html`<nav ${root} aria-label="${label}"><div class="xpui-pagination__set" style="--xpui-pagination-count: ${count}; --xpui-pagination-figures: ${Math.max(2, String(pages).length)}">
  ${step(page - 1, pages, href, "prev", "Back one page", "Back", "M9.8 3.6 5.4 8l4.4 4.4")}
  <div class="xpui-pagination__row"><ol class="xpui-pagination__strip" ${few === undefined ? "" : html`data-xpui-few="${few}"`}>${blades}</ol></div>
  <p class="xpui-pagination__count"><span>Page</span> <span class="xpui-pagination__now">${page}</span> <span>of <span class="xpui-pagination__all">${pages}</span></span></p>
  ${step(page + 1, pages, href, "next", "Next page", "Next", "M6.2 3.6 10.6 8l-4.4 4.4")}
</div>${status}</nav>`;
}
