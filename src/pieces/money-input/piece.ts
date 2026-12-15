import { attributes, definePiece, html } from "../../core/index.ts";
import { fieldMarkup } from "../form-field/markup.ts";
import { atStart, KINDS } from "../text-input/markup.ts";

/** The sign, and whether the currency has cents. Yen has none. */
const MONEY = {
  usd: { sign: "$", name: "dollars", cents: true },
  eur: { sign: "€", name: "euros", cents: true },
  gbp: { sign: "£", name: "pounds", cents: true },
  jpy: { sign: "¥", name: "yen", cents: false },
} as const;
type Currency = keyof typeof MONEY;

export const piece = definePiece({
  name: "money-input",
  title: "Money input",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "money-input.css", module: "money-input.ts" },
  uses: ["form-field", "text-input"],
  params: [
    {
      kind: "enum",
      id: "currency",
      label: "Currency",
      group: "Language",
      description: "The sign in front of the amount. Yen has no cents, so it takes whole numbers.",
      drives: { attr: "data-xpui-currency" },
      default: "usd",
      options: [
        { value: "usd", label: "US dollar" },
        { value: "eur", label: "Euro" },
        { value: "gbp", label: "Pound" },
        { value: "jpy", label: "Yen" },
      ],
    },
    {
      kind: "bool",
      id: "comma",
      label: "Decimal comma",
      group: "Language",
      description: "Use a comma for the decimal point and a space between groups of three.",
      drives: { attr: "data-xpui-comma" },
      default: false,
    },
  ],
  presets: [
    { id: "euro", title: "Euro, decimal comma", values: { currency: "eur", comma: true } },
    { id: "pound", title: "Pound", values: { currency: "gbp" } },
    { id: "yen", title: "Yen, no cents", values: { currency: "jpy" } },
  ],
  markup: (root, { comma, currency }) => {
    const money = MONEY[currency as Currency];
    return html`<div ${root}><div class="xpui-text-input">${fieldMarkup({
      id: "xpui-money-amount",
      label: `Amount in ${money.name}`,
      help: money.cents ? `Type a ${comma ? "comma" : "point"} for cents.` : "Whole numbers only.",
      missing: "Enter an amount.",
      control: (tie) => html`<input ${tie} ${attributes({ ...KINDS.number, name: "amount", dir: "ltr", pattern: money.cents ? String.raw`[0-9]{1,9}([.][0-9]{1,2})?` : String.raw`[0-9]{1,9}` })}>${atStart(html`${money.sign}`)}<span class="xpui-money-input__line" aria-hidden="true" dir="ltr"><span class="xpui-money-input__whole"></span><span class="xpui-money-input__point">${comma ? "," : "."}</span><span class="xpui-money-input__part"></span><span class="xpui-money-input__zeros"></span></span>`,
    })}</div></div>`;
  },
});
