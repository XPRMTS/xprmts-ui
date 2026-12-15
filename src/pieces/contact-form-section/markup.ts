import { html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface LetterWords {
  /** What the sheet is, for a screen reader. Nobody sees it. */
  readonly name: string;
  /** A different prefix for each form on the page. */
  readonly id?: string;
}

type Lines = "subject" | "message" | "email" | "name";

const name = "xpui-contact-form-section";

/** Words, and the ones that take their place while something is wrong. Only one of the two is ever seen. */
const turning = (kind: "label" | "ghost" | "words", ask: Html, wrong?: Html): Html =>
  html`<span class="${`${name}__${kind} ${name}__turn`}">${ask}${wrong ?? ""}</span>`;

export function letterInside({ name: title, id = "xpui-contact" }: LetterWords): Html {
  const label = (line: Lines, words: string | Html): Html => html`<label for="${`${id}-${line}`}">${words}</label>`;
  const wrong = (line: Lines, words: string, empty = words): Html => html`<span class="${`${name}__wrong`}" id="${`${id}-${line}-wrong`}" data-xpui-words="${words}" data-xpui-empty="${empty}" aria-hidden="true">${words}</span>`;
  // the field comes first: what stands behind it goes as soon as something is in it, also where the browser filled it in
  const row = (line: Lines, field: Html, ghost: Html, above: Html | "" = ""): Html => html`<div class="${`${name}__line ${name}__${line}`}">${above}<div class="${`${name}__field`}">${field}${ghost}<div class="${`${name}__copy`}" aria-hidden="true"></div></div><span class="${`${name}__margin`}" aria-hidden="true">${needsAttention()}</span></div>`;
  return html`<div class="xpui-contact-form-section__sheet">
    <div class="xpui-contact-form-section__thirds" aria-hidden="true">
      <div class="xpui-contact-form-section__third"><div class="xpui-contact-form-section__front"></div><div class="xpui-contact-form-section__back">
        <p class="xpui-contact-form-section__from"></p><p class="xpui-contact-form-section__to"></p>
        <p class="xpui-contact-form-section__sending">Sending</p><p class="xpui-contact-form-section__stamp"><span>Sent</span><span class="xpui-contact-form-section__time"></span></p>
      </div></div>
      <div class="xpui-contact-form-section__third"><div class="xpui-contact-form-section__front"></div></div>
      <div class="xpui-contact-form-section__third"><div class="xpui-contact-form-section__front"></div><div class="xpui-contact-form-section__back"></div></div>
    </div>
    <form class="xpui-contact-form-section__form" method="post" aria-label="${title}">
      <div class="xpui-contact-form-section__light" aria-hidden="true"><div class="xpui-contact-form-section__written"></div></div>
      ${row("subject", html`<textarea class="xpui-contact-form-section__input" id="${`${id}-subject`}" name="subject" rows="1" placeholder=" " enterkeyhint="next"></textarea>`, turning("ghost", label("subject", "Subject")))}
      ${row("message", html`<textarea class="xpui-contact-form-section__input" id="${`${id}-message`}" name="message" rows="3" placeholder=" " required></textarea>`, turning("ghost", label("message", "Write your letter"), wrong("message", "Your letter is still empty")))}
      ${row("email", html`<input class="xpui-contact-form-section__input" id="${`${id}-email`}" name="email" type="text" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" enterkeyhint="next" placeholder=" " required>`,
        turning("ghost", html`<span aria-hidden="true">you@example.com</span>`),
        turning("label", label("email", html`Write back to<span class="xpui-contact-form-section__unseen"> your email address</span>`), wrong("email", "Check this address", "Add your address")))}
      ${row("name", html`<input class="xpui-contact-form-section__input" id="${`${id}-name`}" name="name" type="text" autocomplete="name" enterkeyhint="done" placeholder=" " required>`, turning("ghost", label("name", "Your name"), wrong("name", "Sign your name")))}
      <button class="xpui-contact-form-section__send" type="submit">${turning("words", html`<span class="xpui-contact-form-section__plain">Send</span>`, html`<span class="xpui-contact-form-section__wrong" aria-hidden="true">It didn’t send. Send again</span>`)}</button>
    </form>
    <div class="xpui-contact-form-section__post" inert>
      <p class="xpui-contact-form-section__receipt" role="status" tabindex="-1"></p>
      <div class="xpui-contact-form-section__another">${buttonMarkup({ label: "Write another", kind: "quiet" })}</div>
    </div>
  </div>`;
}
