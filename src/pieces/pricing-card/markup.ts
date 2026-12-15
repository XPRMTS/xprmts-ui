import { attributes, html, type Html } from "../../core/index.ts";
import { groupChoices } from "../button-group/markup.ts";
import { buttonMarkup } from "../button/markup.ts";
import { rollingMarkup } from "../rolling-number/markup.ts";

export interface Plan {
  readonly name: string;
  /** The amount for one month when paid by the month, and the amount for one month when paid for a year: as you write them, "9". */
  readonly month: string;
  readonly year: string;
  /** In words, for the year: "You save $24 a year." */
  readonly saving: string;
  readonly features: readonly string[];
  readonly recommended?: boolean;
}

export interface Pricing {
  readonly plans: readonly Plan[];
  readonly billing?: "month" | "year";
  readonly currency: string;
  readonly words: {
    readonly month: string;
    readonly year: string;
    readonly per: string;
    /** What stands under the amount while it is paid by the month: "Billed each month". */
    readonly billed: string;
    readonly recommended: string;
    readonly choose: string;
    readonly chosen: string;
    readonly billing: string;
    readonly plans: string;
    /** The table's row of plan names, for a screen reader: "Plan". */
    readonly plan?: string;
    /** The table, before a plan's name in a row it does not have: "Not in" gives "Not in Small". */
    readonly notIn?: string;
  };
  readonly level?: 2 | 3 | 4;
  /** "table": show one plan in narrow spaces and compare all plans where there is room. */
  readonly layout?: "cards" | "table";
  /** The table: the name of its row of plan names. Two tables on one page that may be read without a script each need their own. */
  readonly group?: string;
}

/** The plan radios belong to no form, so a page's own form never sends the plan the table shows: this id is no form's. */
const NO_FORM = "xpui-pricing-card-no-form";

/** The table's row of plan names: real radio inputs like a button group's, each with a plate that carries the name once more, only to be seen. */
const shownChoices = (name: string, plans: readonly Plan[], shown: string, label: string, recommended: string): Html =>
  html`<div class="xpui-button-group xpui-pricing-card__shown" role="radiogroup" aria-label="${label}">${plans.map((plan) => {
    // the wide table says "Recommended" in the plan's head, where there is room for it; the plan's own sheet says it to a screen reader
    const tag = plan.recommended ? html`<span class="xpui-pricing-card__head-tag" aria-hidden="true">${recommended}</span>` : "";
    return html`<label class="xpui-button-group__item xpui-button-group__choice"><input class="xpui-button-group__input" ${attributes({ type: "radio", name, form: NO_FORM, value: plan.name, ...(plan.name === shown && { checked: "" }) })}>${plan.name}${tag}<span class="xpui-pricing-card__plate" aria-hidden="true">${plan.name}${tag}</span></label>`;
  })}</div>`;

/** A plan's lines. In the table every plan has as many rows as the longest, and a row it does not have says so. */
const featureRows = (plan: Plan, rows: number, notIn: string): Html =>
  rows === 0
    ? html`${plan.features.map((feature) => html`<li>${feature}</li>`)}`
    : html`${Array.from({ length: rows }, (_, at) => (at < plan.features.length ? html`<li>${plan.features[at]!}</li>` : html`<li class="xpui-pricing-card__none">${notIn} ${plan.name}</li>`))}`;

/** The switch for month and year, and the cards under it. The cards share their rows, so names, amounts and buttons line up. */
/**
 * The table's dark copy of a plan's column, shown from 640px over the column itself and cut along the same edge as the plate, so no
 * word ever changes colour where it stands. Only to be seen: hidden from a screen reader and inert. Its button is the real one,
 * which lies above it and keeps its focus ring and its press.
 */
const litCopy = (plan: Plan, amount: string, currency: string, words: Pricing["words"], rows: number): Html =>
  html`<div class="xpui-pricing-card__lit" aria-hidden="true" inert><p class="xpui-pricing-card__price"><span class="xpui-pricing-card__currency">${currency}</span>${rollingMarkup(amount)}<span class="xpui-pricing-card__per">${words.per}</span></p><p class="xpui-pricing-card__saving"><span class="xpui-pricing-card__billed">${words.billed}</span><span class="xpui-pricing-card__yearly">${plan.saving}</span></p><ul class="xpui-pricing-card__features">${featureRows(plan, rows, words.notIn ?? "Not in")}</ul></div>`;

export const pricingInside = ({ plans, billing = "month", currency, words, level = 3, layout = "cards", group = "xpui-pricing-card-plan" }: Pricing): Html => {
  const table = layout === "table";
  const rows = table ? Math.max(0, ...plans.map((plan) => plan.features.length)) : 0;
  const shown = (plans.find((plan) => plan.recommended) ?? plans[0])?.name ?? "";
  return html`<div class="xpui-pricing-card__switch-row"><div class="xpui-button-group xpui-pricing-card__switch" role="radiogroup" aria-label="${words.billing}">${groupChoices("billing", [words.month, words.year], billing === "year" ? words.year : words.month)}</div></div>${
    table ? shownChoices(group, plans, shown, words.plan ?? "Plan", words.recommended) : ""
  }<ul class="xpui-pricing-card__plans" aria-label="${words.plans}"${table ? html` style="--xpui-pricing-card-rows: ${Math.max(1, rows) /* a table keeps one row of room even when no plan has a line */}"` : ""}>${plans.map(
    (plan) =>
      html`<li ${attributes({ class: "xpui-pricing-card__plan", "data-xpui-month": plan.month, "data-xpui-year": plan.year, ...(plan.recommended && { "data-xpui-recommended": "" }) })}><div class="xpui-pricing-card__head"><h${level} class="xpui-pricing-card__name">${plan.name}</h${level}>${plan.recommended ? html`<span class="xpui-pricing-card__tag">${words.recommended}</span>` : ""}</div><p class="xpui-pricing-card__price"><span class="xpui-pricing-card__currency">${currency}</span>${rollingMarkup(billing === "year" ? plan.year : plan.month)}<span class="xpui-pricing-card__per">${words.per}</span></p><p class="xpui-pricing-card__saving"><span class="xpui-pricing-card__billed">${words.billed}</span><span class="xpui-pricing-card__yearly">${plan.saving}</span></p><ul class="xpui-pricing-card__features">${featureRows(plan, rows, words.notIn ?? "Not in")}</ul>${buttonMarkup({
        label: `${words.choose} ${plan.name}`,
        resting: `${plan.name} ${words.chosen}`,
        kind: "quiet",
        slice: "none",
        className: "xpui-pricing-card__button",
      })}${table ? litCopy(plan, billing === "year" ? plan.year : plan.month, currency, words, rows) : ""}</li>`,
  )}</ul><span class="xpui-pricing-card__said" role="status"></span>`;
};
