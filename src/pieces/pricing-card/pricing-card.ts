import { putBack } from "../../behaviours/attributes.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";
import { mountButtons } from "../button/inside.ts";
import { mount as mountNumber } from "../rolling-number/rolling-number.ts";

export const defaults = {};

/** On the cards, when a button was pressed: `detail.plan` is the name of the card, `detail.billing` is "month" or "year". */
export const CHOOSE = "xpui-pricing-card-choose";

export type Billing = "month" | "year";

let copies = 0;

/**
 * Cards for a few plans, paid by the month or by the year. Switching rolls every amount at once and shows the saving in room that
 * was kept for it. The buttons say which card was chosen.
 */
export const mount = createMount(defaults, ({ root, signal }) => {
  const plans = [...root.querySelectorAll<HTMLElement>(".xpui-pricing-card__plan")];
  const radios = [...root.querySelectorAll<HTMLInputElement>(".xpui-pricing-card__switch input")];
  // the table: which plan is shown, as real radio inputs in the row of plan names. The stylesheet shows the selected plan or highlights its column.
  const choices = [...root.querySelectorAll<HTMLInputElement>(".xpui-pricing-card__shown input")];
  const said = root.querySelector<HTMLElement>(".xpui-pricing-card__said");
  const names = plans.map((plan) => plan.querySelector(".xpui-pricing-card__name")?.textContent?.trim() ?? "");
  // the table's plan goes back to the markup's while its radios still have the name the script gave, so a page's radio of
  // the markup's name keeps its choice; when the names are back the page's checked one is checked again, after putBack
  const first = Math.max(0, choices.findIndex((choice) => choice.hasAttribute("checked")));
  const given = choices[0]?.getAttribute("name") ?? "";
  const theirs = given
    ? [...(root.getRootNode() as ParentNode).querySelectorAll<HTMLInputElement>("input")].filter((input) => input.getAttribute("name") === given && !choices.includes(input))
    : [];
  let kept: HTMLInputElement | undefined;
  signal.addEventListener("abort", () => {
    kept = theirs.find((input) => input.checked);
    choices.forEach((choice, i) => (choice.checked = i === first));
  });
  // everything the script writes on the markup is given back when it ends: names, the said line, the billing
  putBack(signal, [[root, "data-xpui-billing"], ...[...radios, ...choices].map((input) => [input, "name"] as const)]);
  const numbers = plans.map((plan) => mountNumber(plan.querySelector<HTMLElement>(".xpui-rolling-number")!));
  // the table's dark copy of each column has its own amounts, which roll with the others
  const copied = plans.map((plan) => plan.querySelector<HTMLElement>(".xpui-pricing-card__lit .xpui-rolling-number"));
  const lit = copied.map((number) => (number ? mountNumber(number) : undefined));
  mountButtons(root, signal);
  const buttons = plans.map((plan) => mountButton(plan.querySelector<HTMLElement>(".xpui-button")!));
  // two copies on one page are two groups. A page's own radios of the table's markup name had their choice taken while the page was
  // read, by the table's checked one: once the table has a name of its own, every group gets its markup choice back
  const group = `xpui-pricing-card-${++copies}`;
  for (const radio of radios) radio.setAttribute("name", group);
  for (const choice of choices) choice.setAttribute("name", `${group}-plan`);
  for (const each of [choices, theirs]) if (!each.some((input) => input.checked)) for (const input of each) if (input.hasAttribute("checked")) input.checked = true;
  /** The plan that is shown is the checked one, read each time: a press before the script came stands, and so does the choice
   * the browser puts back after Back, which may come after the script, under the name the script gave, without a change event.
   * None checked: the markup's. */
  const shown = (): number => {
    const at = choices.findIndex((choice) => choice.checked);
    return at >= 0 ? at : first;
  };
  const settle = (): void => {
    const at = shown();
    choices.forEach((choice, i) => (choice.checked = i === at));
  };
  settle();
  const later = setTimeout(settle, 0);
  signal.addEventListener("abort", () => clearTimeout(later));
  root.ownerDocument?.defaultView?.addEventListener("pageshow", settle, { signal });
  let billing: Billing = root.getAttribute("data-xpui-billing") === "year" ? "year" : "month";
  const written = billing;
  // a group of the same name lets only one copy keep its choice while the page is read: each is put back
  radios.forEach((radio, i) => (radio.checked = (i === 1) === (billing === "year")));
  const unit = root.querySelector(".xpui-pricing-card__per")?.textContent?.trim() ?? "";
  const currency = root.querySelector(".xpui-pricing-card__currency")?.textContent?.trim() ?? "";

  let chosen: number | undefined;

  function show(next: Billing, tell: boolean): void {
    billing = next;
    if (next === "year") root.setAttribute("data-xpui-billing", "year");
    else root.removeAttribute("data-xpui-billing");
    plans.forEach((plan, i) => {
      const amount = plan.getAttribute(`data-xpui-${next}`) ?? "";
      numbers[i]!.set(amount);
      lit[i]?.set(amount);
    });
    radios.forEach((radio, i) => (radio.checked = (i === 1) === (next === "year")));
    if (tell && said) said.textContent = names.map((name, i) => `${name} ${currency}${numbers[i]!.value()} ${unit}`).join(", ");
  }
  function showPlan(at: number, tell: boolean): void {
    if (at < 0 || at >= choices.length) return;
    choices.forEach((choice, i) => (choice.checked = i === at));
    if (tell && said) said.textContent = `${names[at]} ${currency}${numbers[at]!.value()} ${unit}`;
  }
  function choose(at: number | undefined): void {
    chosen = at;
    buttons.forEach((button, i) => button.setResting(i === at));
  }

  for (const radio of radios) radio.addEventListener("change", () => radio.checked && show(radios.indexOf(radio) === 1 ? "year" : "month", true), { signal });
  for (const choice of choices) choice.addEventListener("change", () => choice.checked && showPlan(choices.indexOf(choice), true), { signal });
  root.addEventListener(
    "click",
    ({ target }) => {
      const at = plans.findIndex((plan) => plan.contains(target as Node) && (target as Element).closest(".xpui-pricing-card__button"));
      if (at < 0 || at === chosen) return;
      choose(at);
      showPlan(at, false);
      root.dispatchEvent(new CustomEvent(CHOOSE, { bubbles: true, detail: { plan: names[at], billing } }));
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    for (const button of buttons) button.setResting(false);
    if (kept) kept.checked = true;
    if (said) said.textContent = "";
    // the amounts as the markup wrote them, then the numbers' own markup
    plans.forEach((plan, i) => {
      const amount = plan.getAttribute(`data-xpui-${written}`) ?? "";
      numbers[i]!.set(amount);
      lit[i]?.set(amount);
    });
    for (const number of [...numbers, ...lit]) number?.destroy();
  });

  return {
    /** Rolls every amount to "month" or "year". It tells nobody. */
    set(next: Billing): void {
      if (!signal.aborted && next !== billing) show(next, false);
    },
    billing: (): Billing => billing,
    /** The name of the card that was chosen, or `undefined`. */
    chosen: (): string | undefined => (chosen === undefined ? undefined : names[chosen]),
    /** Takes the choice back: every button says what it will do again. */
    clear: (): void => choose(undefined),
    /** The table: the name of the plan that is shown, or `undefined` on the cards. */
    plan: (): string | undefined => (choices.length > 0 ? names[shown()] : undefined),
    /** The table: shows the plan of that name, as a press on its name would. It tells nobody. */
    show(name: string): void {
      if (!signal.aborted) showPlan(names.indexOf(name), false);
    },
  };
});
