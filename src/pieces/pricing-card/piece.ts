import { definePiece, html } from "../../core/index.ts";
import { pricingInside, type Plan } from "./markup.ts";

/** An invented storage plan with round sample amounts. Nothing here is a price of ours. */
const plans: readonly Plan[] = [
  { name: "Small", month: "4", year: "3", saving: "You save $12 a year.", features: ["10 GB of storage", "1 shared folder"] },
  { name: "Medium", month: "9", year: "7", saving: "You save $24 a year.", features: ["100 GB of storage", "5 shared folders", "Deleted files kept 30 days"], recommended: true },
  { name: "Large", month: "18", year: "14", saving: "You save $48 a year.", features: ["1 TB of storage", "Unlimited shared folders", "Deleted files kept a year"] },
];

export const piece = definePiece({
  name: "pricing-card",
  title: "Pricing card",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "pricing-card.css", module: "pricing-card.ts" },
  uses: ["button", "button-group", "rolling-number"],
  params: [
    {
      kind: "enum",
      id: "layout",
      label: "Layout",
      group: "Cards",
      description: "The table shows one plan below 640px. Wider tables compare all plans. Cards stack below 560px.",
      drives: { attr: "data-xpui-layout" },
      default: "cards",
      options: [
        { value: "table", label: "Table" },
        { value: "cards", label: "Cards" },
      ],
    },
    {
      kind: "number",
      id: "cards",
      label: "Cards",
      group: "Cards",
      description: "How many stand side by side. Under 560px they stand in one column.",
      drives: { attr: "data-xpui-cards" },
      default: 3,
      min: 1,
      max: 3,
      step: 1,
    },
    {
      kind: "enum",
      id: "billing",
      label: "Paid by the",
      group: "Cards",
      description: "What the amounts say when the page opens.",
      drives: { attr: "data-xpui-billing" },
      default: "month",
      options: [
        { value: "month", label: "Month" },
        { value: "year", label: "Year" },
      ],
    },
    {
      kind: "number",
      id: "group",
      label: "Table on the page",
      group: "Cards",
      description: "The table's row of plan names is named by this number. A page with two tables gives each its own, so that they keep their own plan even without a script.",
      drives: { attr: "data-xpui-group" },
      default: 1,
      min: 1,
      max: 99,
      step: 1,
    },
  ],
  presets: [
    { id: "two", title: "Two cards", values: { cards: 2 } },
    { id: "yearly", title: "Paid by the year", values: { billing: "year" } },
    { id: "table", title: "Table", values: { layout: "table" } },
  ],
  markup: (root, { cards, billing, layout, group }) =>
    html`<section ${root}>${pricingInside({
      plans: (cards === 1 ? [plans[1]!] : cards === 2 ? [plans[0]!, { ...plans[1]! }] : plans) as readonly Plan[],
      billing: billing === "year" ? "year" : "month",
      currency: "$",
      layout: layout === "table" ? "table" : "cards",
      ...(Number(group) > 1 && { group: `xpui-pricing-card-plan-${Number(group)}` }),
      words: { month: "Monthly", year: "Yearly", per: "a month", billed: "Billed each month", recommended: "Recommended", choose: "Choose", chosen: "chosen", billing: "Billing", plans: "Storage plans", plan: "Plan", notIn: "Not in" },
    })}</section>`,
});
