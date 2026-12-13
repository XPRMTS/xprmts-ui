import { attributes, html, type Html } from "../../core/index.ts";

export interface FooterMarkup {
  readonly name: string | Html;
  readonly groups: readonly { readonly title: string; readonly links: readonly { readonly words: string; readonly href: string }[] }[];
  /** One line at the end: a text, or markup, such as a status light with its words. */
  readonly last: string | Html;
}

export const footerInside = ({ name, groups, last }: FooterMarkup): Html =>
  html`<div class="xpui-site-footer__top"><p class="xpui-site-footer__name">${name}</p>${groups.map(
    ({ title, links }) =>
      html`<nav class="xpui-site-footer__group" ${attributes({ "aria-label": title })}><p class="xpui-site-footer__title">${title}</p><ul class="xpui-site-footer__list">${links.map(
        ({ words, href }) => html`<li><a class="xpui-site-footer__link" ${attributes({ href })}>${words}</a></li>`,
      )}</ul></nav>`,
  )}</div><p class="xpui-site-footer__last">${last}</p>`;
