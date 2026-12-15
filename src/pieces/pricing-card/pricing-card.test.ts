import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo, demoFor } from "./demo.ts";
import { pricingInside, type Pricing } from "./markup.ts";
import { piece } from "./piece.ts";
import { CHOOSE, mount } from "./pricing-card.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(values: object = {}) {
  const page = fakePage();
  const all = normalizeValues(piece, values as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const plans = root.querySelectorAll(".xpui-pricing-card__plan") as Item[];
  const radios = root.querySelectorAll("input") as (Item & { checked: boolean })[];
  const pick = (i: number): void => {
    radios.forEach((radio, at) => (radio.checked = at === i));
    radios[i]!.dispatchEvent(new Event("change", { bubbles: true }));
  };
  /** The amounts as the rolling numbers have them written. */
  const digits = (): string[] => plans.map((plan) => plan.querySelector(".xpui-rolling-number__said")!.textContent);
  return { page, root, copy, plans, pick, digits };
}

test("one, two or three cards, and the switch rolls every amount, with the saving written in each", () => {
  for (const [cards, count] of [[1, 1], [2, 2], [3, 3]] as const) assert.equal(open({ cards }).plans.length, count);
  const { copy, pick, digits, root } = open();
  assert.deepEqual([copy.billing(), digits()], ["month", ["4", "9", "18"]]);
  pick(1);
  assert.deepEqual([copy.billing(), root.getAttribute("data-xpui-billing")], ["year", "year"]);
  mock.timers.tick(1000);
  assert.deepEqual(digits(), ["3", "7", "14"]);
  pick(0);
  mock.timers.tick(1000);
  assert.deepEqual([digits(), root.hasAttribute("data-xpui-billing")], [["4", "9", "18"], false]);
});

test("a press chooses a card, the others say what they will do, and the page hears which", () => {
  const { copy, plans, pick } = open();
  const told: unknown[] = [];
  copy.root.addEventListener(CHOOSE, (event) => told.push((event as CustomEvent).detail));
  pick(1);
  plans[1]!.querySelector(".xpui-button")!.dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual([copy.chosen(), told], ["Medium", [{ plan: "Medium", billing: "year" }]]);
  plans[1]!.querySelector(".xpui-button")!.dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(told.length, 1, "the same card is not chosen twice");
  copy.clear();
  assert.equal(copy.chosen(), undefined);
});

test("the room under the amount is used: how it is billed by the month, the saving by the year, one line in one place", () => {
  const { plans, root } = open();
  const words = (plan: Item, name: string): string => plan.querySelector(`.xpui-pricing-card__${name}`)!.textContent;
  assert.deepEqual(plans.map((plan) => words(plan, "billed")), ["Billed each month", "Billed each month", "Billed each month"]);
  assert.deepEqual(plans.map((plan) => words(plan, "yearly")), ["You save $12 a year.", "You save $24 a year.", "You save $48 a year."]);
  assert.ok(plans.every((plan) => plan.querySelectorAll(".xpui-pricing-card__saving").length === 1), "one line each, so one place");
  assert.equal(root.hasAttribute("data-xpui-billing"), false);
});

test("a chosen button is not left to float: it takes a fill of its own, in the light and the dark card", () => {
  const css = readFileSync(new URL("./pricing-card.css", import.meta.url), "utf8");
  const rule = css.match(/\.xpui-pricing-card__button\[data-xpui-state="resting"\] \{([^}]*)\}/g) ?? [];
  assert.ok(rule.some((block) => /--xpui-button-fill: var\(--xpui-pricing-card-decided\)/.test(block)), "its fill is the card's decided fill, not the button's transparent one");
  assert.match(css, /\[data-xpui-recommended\] \{\n  --xpui-pricing-card-decided: color-mix\(in oklab, var\(--xpui-block\), var\(--xpui-on-block\)/, "the dark card has its own step");
});

test("month or year: one plate marks the chosen one, and the words and the line under the amount are cut at its pace", () => {
  const css = readFileSync(new URL("./pricing-card.css", import.meta.url), "utf8");
  const pace = (property: string): string | undefined => css.match(new RegExp(`transition: ${property} ([^;]+?)(?:, visibility[^;]*)?;`))?.[1];
  assert.ok(pace("translate"));
  assert.deepEqual([pace("background-position"), pace("clip-path")], [pace("translate"), pace("translate")]);
  assert.doesNotMatch(css.match(/__saving > \* \{[^}]*\}/)![0], /opacity/, "neither line is ever pale: there is no empty moment between them");
});

test("two copies on a page are not linked: each keeps its own choice, and nothing moves by itself", () => {
  const [a, b] = [open({ billing: "month" }), open({ billing: "year" })];
  assert.deepEqual([a.copy.billing(), b.copy.billing()], ["month", "year"]);
  a.pick(1);
  a.page.frames(300, 20);
  assert.deepEqual([a.copy.billing(), b.copy.billing(), b.root.getAttribute("data-xpui-billing")], ["year", "year", "year"]);
  b.pick(0);
  mock.timers.tick(5000);
  b.page.frames(300, 20);
  assert.deepEqual([a.copy.billing(), b.copy.billing()], ["year", "month"], "pressing in the second does not move the first");
  // nothing plays on its own after the copies were made: only the demo does, when a page asks it to
  mock.timers.tick(20_000);
  assert.deepEqual([a.copy.billing(), b.copy.billing(), a.page.waiting() + b.page.waiting()], ["year", "month", 0]);
  const groups = [a, b].map(({ root }) => [...(root.querySelectorAll("input") as Item[])].map((input) => input.getAttribute("name")));
  assert.equal(new Set(groups.flat()).size, 2, "one group of radio buttons each");
  assert.ok(groups.every((names) => new Set(names).size === 1));
});

test("two copies on a page are two groups", () => {
  const [a, b] = [open(), open()];
  const name = (one: typeof a): string | null => one.root.querySelector("input")!.getAttribute("name");
  assert.notEqual(name(a), name(b));
});

test("its demo can be stopped anywhere, and leaves the cards as they were", () =>
  checkDemo(demo, () => {
    const { page, root, copy, digits } = open();
    return { page, copy, look: () => [copy.billing(), copy.chosen(), digits()], use: () => void root.dispatchEvent(new CustomEvent(CHOOSE, { bubbles: true, detail: { plan: "Medium", billing: "month" } })) };
  }));

// ---- the second layout: the pricing table (data-xpui-layout="table"), on the same markup and the same data

function openTable(values: object = {}) {
  const opened = open({ layout: "table", ...values });
  const { root } = opened;
  const shown = root.querySelectorAll(".xpui-pricing-card__shown input") as (Item & { checked: boolean })[];
  const months = root.querySelectorAll(".xpui-pricing-card__switch input") as (Item & { checked: boolean })[];
  const show = (i: number): void => {
    shown.forEach((radio, at) => (radio.checked = at === i));
    shown[i]!.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const year = (on: boolean): void => {
    months.forEach((radio, at) => (radio.checked = (at === 1) === on));
    months[on ? 1 : 0]!.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const checked = (): number => shown.findIndex((radio) => radio.checked);
  const said = (): string => root.querySelector(".xpui-pricing-card__said")!.textContent;
  return { ...opened, shown, show, year, checked, said };
}

/** The words the piece's own example has, and its plans. */
const samplePricing: Pricing = {
  currency: "$",
  plans: [
    { name: "Small", month: "4", year: "3", saving: "You save $12 a year.", features: ["10 GB of storage", "1 shared folder"] },
    { name: "Medium", month: "9", year: "7", saving: "You save $24 a year.", features: ["100 GB of storage", "5 shared folders", "Deleted files kept 30 days"], recommended: true },
  ],
  words: { month: "Monthly", year: "Yearly", per: "a month", billed: "Billed each month", recommended: "Recommended", choose: "Choose", chosen: "chosen", billing: "Billing", plans: "Storage plans" },
};

const cardCss = (): string => readFileSync(new URL("./pricing-card.css", import.meta.url), "utf8");

test("the cards stay as they were: no row of plan names, no empty rows, no layout attribute", () => {
  const { root, plans } = open();
  assert.equal(root.hasAttribute("data-xpui-layout"), false);
  assert.equal(root.querySelectorAll(".xpui-pricing-card__shown").length, 0);
  assert.equal(root.querySelectorAll(".xpui-pricing-card__none").length, 0);
  assert.deepEqual(plans.map((plan) => plan.querySelectorAll(".xpui-pricing-card__features li").length), [2, 3, 3]);
});

test("table: one markup with a layout attribute, a row of plan names, and every plan the same rows, a missing one says so", () => {
  const { root, plans, shown, checked } = openTable();
  assert.equal(root.getAttribute("data-xpui-layout"), "table");
  assert.deepEqual(shown.map((radio) => radio.getAttribute("value")), ["Small", "Medium", "Large"]);
  assert.equal(checked(), 1, "the recommended plan is shown first");
  assert.equal(root.querySelector(".xpui-pricing-card__shown")!.getAttribute("role"), "radiogroup");
  const rows = plans.map((plan) => [...(plan.querySelector(".xpui-pricing-card__features")!.querySelectorAll("li") as Item[])].map((row) => row.textContent));
  assert.deepEqual(rows.map((list) => list.length), [3, 3, 3]);
  assert.equal(rows[0]![2], "Not in Small");
  assert.equal(plans[0]!.querySelector(".xpui-pricing-card__features")!.querySelectorAll(".xpui-pricing-card__none").length, 1);
  assert.equal(root.querySelector(".xpui-pricing-card__plans")!.getAttribute("style"), "--xpui-pricing-card-rows: 3");
  // the plate's copy of a name is only seen, never heard
  const plate = root.querySelector(".xpui-pricing-card__shown .xpui-pricing-card__plate")!;
  assert.deepEqual([plate.getAttribute("aria-hidden"), plate.textContent], ["true", "Small"]);
  // the wide head says "Recommended" only to the eye: the plan's sheet says it to a screen reader
  const heads = root.querySelectorAll(".xpui-pricing-card__shown label") as Item[];
  assert.deepEqual(heads.map((head) => head.querySelectorAll(".xpui-pricing-card__head-tag").length), [0, 2, 0], "in the name and in its plate");
  assert.equal(heads[1]!.querySelector(".xpui-pricing-card__head-tag")!.getAttribute("aria-hidden"), "true");
  assert.equal(heads[1]!.querySelectorAll(".xpui-pricing-card__plate .xpui-pricing-card__head-tag").length, 1, "the other one is in the plate, which is hidden as a whole");
  assert.equal(plans[1]!.querySelector(".xpui-pricing-card__tag")!.textContent, "Recommended");
});

test("table: two plans give two names and the recommended one is shown, one plan one name", () => {
  const { checked, shown } = openTable({ cards: 2 });
  assert.deepEqual([shown.length, checked()], [2, 1]);
  assert.equal(openTable({ cards: 1 }).shown.length, 1);
});

test("table: showing a plan is heard once, with its amount, and the handle knows it", () => {
  const { copy, show, said, checked } = openTable();
  assert.equal(copy.plan(), "Medium");
  show(2);
  assert.deepEqual([copy.plan(), checked(), said()], ["Large", 2, "Large $18 a month"]);
  copy.show("Small");
  assert.deepEqual([copy.plan(), checked(), said()], ["Small", 0, "Large $18 a month"], "show() tells nobody");
  copy.show("Nothing like it");
  assert.equal(copy.plan(), "Small", "a name that is not there changes nothing");
});

test("table: the month and year switch rolls every amount, as on the cards", () => {
  const { copy, year, digits, show, said } = openTable();
  year(true);
  mock.timers.tick(1000);
  assert.deepEqual([copy.billing(), digits()], ["year", ["3", "7", "14"]]);
  show(0);
  assert.equal(said(), "Small $3 a month");
});

test("table: a plan's button chooses it and shows it, and the page hears which", () => {
  const { copy, plans, checked } = openTable();
  const told: unknown[] = [];
  copy.root.addEventListener(CHOOSE, (event) => told.push((event as CustomEvent).detail));
  plans[2]!.querySelector(".xpui-button")!.dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual([copy.chosen(), copy.plan(), checked(), told], ["Large", "Large", 2, [{ plan: "Large", billing: "month" }]]);
});

test("table: two copies are two groups of plans and two of billing, and nothing moves by itself", () => {
  const [a, b] = [openTable(), openTable()];
  const names = (one: typeof a, part: string): string[] => [...(one.root.querySelectorAll(`.xpui-pricing-card__${part} input`) as Item[])].map((input) => input.getAttribute("name")!);
  const all = [a, b].flatMap((one) => [...new Set(names(one, "shown")), ...new Set(names(one, "switch"))]);
  assert.equal(new Set(all).size, 4);
  a.show(0);
  assert.deepEqual([a.copy.plan(), b.copy.plan()], ["Small", "Medium"]);
  mock.timers.tick(20_000);
  assert.equal(a.page.waiting() + b.page.waiting(), 0);
});

/** All of an element as text, attributes in name order: what outerHTML would compare. */
const written = (node: Item | string): string =>
  typeof node === "string"
    ? node
    : `<${node.localName}${[...(node as unknown as { given: Map<string, string> }).given].sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => ` ${name}="${value}"`).join("")}>${node.nodes.map(written).join("")}</${node.localName}>`;

test("table: destroy puts the shown plan back as the markup had it", () => {
  const { copy, show, checked } = openTable();
  show(2);
  copy.destroy();
  assert.equal(checked(), 1);
});

test("destroy leaves the markup exactly as it was: names, the said line, the rolling numbers, both layouts and both billings", () => {
  for (const values of [{ layout: "table" }, { layout: "table", billing: "year" }, {}, { billing: "year" }]) {
    const page = fakePage();
    const all = normalizeValues(piece, values as never);
    const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
    page.body.append(root);
    const before = written(root);
    const copy = mount(asRoot(root));
    const shown = root.querySelectorAll(".xpui-pricing-card__shown input") as (Item & { checked: boolean })[];
    if (shown.length > 0) {
      shown.forEach((radio, at) => (radio.checked = at === 2));
      shown[2]!.dispatchEvent(new Event("change", { bubbles: true }));
    }
    copy.set(copy.billing() === "month" ? "year" : "month");
    mock.timers.tick(1000);
    page.frames(60, 20);
    copy.destroy();
    mock.timers.tick(1000);
    assert.equal(written(root), before, JSON.stringify(values));
  }
});

test("table: the plan radios have a name of their own, are no one's form field, and two tables keep their own choice", () => {
  const twice = (group?: string) => {
    const page = fakePage();
    const markup = (name?: string) =>
      pricingInside({ ...samplePricing, layout: "table", ...(name !== undefined && { group: name }) }).toString();
    const [a, b] = page.read(`<section>${markup(group)}</section><section>${markup(group === undefined ? undefined : `${group}-2`)}</section>`) as [Item, Item];
    return [a, b].map((one) => one.querySelectorAll(".xpui-pricing-card__shown input") as Item[]) as [Item[], Item[]];
  };
  const [a, b] = twice("plans-a");
  assert.deepEqual([...new Set(a.map((input) => input.getAttribute("name")))], ["plans-a"]);
  assert.deepEqual([...new Set(b.map((input) => input.getAttribute("name")))], ["plans-a-2"]);
  assert.deepEqual([a, b].map((group) => group.filter((input) => input.hasAttribute("checked")).length), [1, 1], "each its own checked plan");
  const [plain] = twice();
  assert.notEqual(plain[0]!.getAttribute("name"), "plan", "never the plain name a page's own field may have");
  // a form the radios belong to by name only: none, so a page's own form sends no plan from the table
  assert.ok(plain.every((input) => input.getAttribute("form") === "xpui-pricing-card-no-form"));
});

test("table: on mount a page's own radio of the same name keeps its choice, and the table's group gets its markup choice back", () => {
  const page = fakePage();
  const all = normalizeValues(piece, { layout: "table" } as never);
  const markup = piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
  const [theirs, root] = page.read(`<p><input type="radio" name="xpui-pricing-card-plan" value="theirs" checked></p>${markup}`) as [Item, Item];
  page.body.append(theirs, root);
  const own = theirs.querySelector("input") as Item & { checked: boolean; defaultChecked: boolean };
  own.checked = false; // as the browser leaves it, once the table's checked radio of the same name was read after it
  const shown = root.querySelectorAll(".xpui-pricing-card__shown input") as (Item & { checked: boolean })[];
  const table = mount(asRoot(root));
  assert.equal(own.checked, true, "theirs has its own choice back");
  assert.equal(own.getAttribute("name"), "xpui-pricing-card-plan");
  assert.deepEqual([table.plan(), shown.findIndex((radio) => radio.checked)], ["Medium", 1]);
  // the page's rule for one group, which this fake page leaves out: a radio that is checked, or is checked while it joins a group
  // by its name, unchecks the others of that name
  const all4 = [own, ...shown];
  const on = new Map(all4.map((radio) => [radio, radio.checked]));
  const others = (radio: Item): (Item & { checked: boolean })[] => all4.filter((other) => other !== radio && other.getAttribute("name") === radio.getAttribute("name"));
  for (const radio of all4) {
    const named = radio.setAttribute.bind(radio);
    Object.defineProperty(radio, "checked", { configurable: true, get: () => on.get(radio), set: (yes: boolean) => { if (yes) for (const other of others(radio)) on.set(other, false); on.set(radio, yes); } });
    Object.defineProperty(radio, "setAttribute", { configurable: true, value: (name: string, value: string) => { named(name, value); if (name === "name" && on.get(radio)) for (const other of others(radio)) on.set(other, false); } });
  }
  table.destroy();
  assert.equal(own.checked, true, "destroy leaves theirs alone too");
});

test("table: no lines at all is still one row of room, never an empty grid", () => {
  const page = fakePage();
  const [root] = page.read(`<section>${pricingInside({ ...samplePricing, layout: "table", plans: samplePricing.plans.map((plan) => ({ ...plan, features: [] })) }).toString()}</section>`) as [Item];
  assert.equal(root.querySelector(".xpui-pricing-card__plans")!.getAttribute("style"), "--xpui-pricing-card-rows: 1");
});

test("table: each plan has one dark copy of its column, only to be seen, with its own amounts that follow the switch", () => {
  const { plans, year } = openTable();
  for (const plan of plans) {
    const lit = plan.querySelectorAll(".xpui-pricing-card__lit") as Item[];
    assert.equal(lit.length, 1);
    assert.deepEqual([lit[0]!.getAttribute("aria-hidden"), lit[0]!.hasAttribute("inert")], ["true", true]);
    assert.equal(lit[0]!.querySelectorAll("button").length, 0, "nothing in it can be pressed");
  }
  year(true);
  mock.timers.tick(1000);
  assert.deepEqual(plans.map((plan) => plan.querySelector(".xpui-pricing-card__lit")!.querySelector(".xpui-rolling-number__said")!.textContent), ["3", "7", "14"]);
});

test("table: switch plans immediately and animate only the marker", () => {
  const css = cardCss();
  const table = css.slice(css.indexOf("/* the pricing table"));
  assert.ok(table.length > 200, "the table has its own part of the stylesheet");
  assert.match(table, /@container xpui-pricing-card \(min-width: 640px\)/, "the wide form follows the container, never the window");
  assert.match(table, /@container xpui-pricing-card \(max-width: 639\.98px\)/);
  assert.match(table, /__shown::after/);
  assert.match(table, /transition: translate var\(--xpui-spring-turn-duration\) var\(--xpui-spring-turn, linear\)/);
  assert.match(table, /prefers-reduced-motion: no-preference/);
  assert.doesNotMatch(table, /transition:[^;]*(?:clip-path|visibility)/);
  assert.match(table, /--xpui-pricing-card-sheet: hidden;\s+pointer-events: none/);
  assert.match(table, /& :is\(\.xpui-pricing-card__plate, \.xpui-pricing-card__lit\) \{\n\s+clip-path: inset/, "the name's plate and the column's copy are cut alike");
  assert.doesNotMatch(table, /nth-child\(4\)|nth-last-child\(4\)/, "one to three plans: no rules for a fourth");
  assert.doesNotMatch(table, /opacity:|blur|gradient/, "a hard edge, nothing pale or soft");
});

test("table: its demo can be stopped anywhere, and leaves the table as it was", () =>
  checkDemo(demoFor({ layout: "table" } as never), () => {
    const { page, root, copy, digits } = openTable();
    return { page, copy, look: () => [copy.billing(), copy.plan(), copy.chosen(), digits()], use: () => void root.dispatchEvent(new CustomEvent(CHOOSE, { bubbles: true, detail: { plan: "Large", billing: "month" } })) };
  }));

// ---- review 2

const tablePart = (): string => {
  const css = cardCss();
  return css.slice(css.indexOf("/* the pricing table"));
};

test("table: two default copies without a group share one name until the script gives each its own; two given groups never share", () => {
  const page = fakePage();
  const markup = (values: object): string => {
    const all = normalizeValues(piece, { layout: "table", ...values } as never);
    return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
  };
  const names = (root: Item): string[] => [...new Set((root.querySelectorAll(".xpui-pricing-card__shown input") as Item[]).map((input) => input.getAttribute("name")!))];
  const [a, b] = page.read(markup({}) + markup({})) as [Item, Item];
  page.body.append(a, b);
  assert.deepEqual([names(a), names(b)], [["xpui-pricing-card-plan"], ["xpui-pricing-card-plan"]], "the note says: a page with two tables gives each its own group");
  const [one, two] = [mount(asRoot(a)), mount(asRoot(b))];
  assert.notDeepEqual(names(a), names(b));
  assert.deepEqual([one.plan(), two.plan()], ["Medium", "Medium"]);
  const [c, d] = page.read(markup({ group: 1 }) + markup({ group: 2 })) as [Item, Item];
  assert.deepEqual([names(c), names(d)], [["xpui-pricing-card-plan"], ["xpui-pricing-card-plan-2"]]);
});

test("table: the script starts from the plan that is checked when it comes (a press before it), and destroy still gives back the markup's", () => {
  const page = fakePage();
  const all = normalizeValues(piece, { layout: "table" } as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const shown = root.querySelectorAll(".xpui-pricing-card__shown input") as (Item & { checked: boolean })[];
  shown.forEach((radio, at) => (radio.checked = at === 2));
  const table = mount(asRoot(root));
  assert.equal(table.plan(), "Large");
  table.destroy();
  assert.equal(shown.findIndex((radio) => radio.checked), 1);
});

test("table: forced colours keep every word on its own ground, and the ring follows the dark copy as it comes", () => {
  const table = tablePart();
  const forced = table.slice(table.indexOf("@media (forced-colors: active)"));
  assert.match(forced, /--xpui-pricing-card-soft: HighlightText/, "the copy's quieter words");
  assert.match(forced, /border-top-color: HighlightText/, "the copy's rows");
  assert.match(forced, /\[data-xpui-recommended\][^{]*\{[^}]*forced-color-adjust: auto/, "the wide table's recommended plan is the system's again");
  assert.match(forced, /__plan \{\s+background: Canvas;\s+border-color: CanvasText;\s+color: CanvasText;/);
  assert.match(forced, /__plan\[data-xpui-recommended\] \{ --xpui-pricing-card-soft: CanvasText; \}/);
  assert.match(table, /@property --xpui-pricing-card-lit \{/);
  assert.match(table, /outline-color: color-mix\(in oklab, var\(--xpui-on-block\) calc\(var\(--xpui-pricing-card-lit\) \* 100%\), var\(--xpui-focus\)\)/);
  assert.equal((table.match(/outline-color/g) ?? []).length, 2, "one rule for the ring, and one for it in forced colours");
  assert.match(forced, /__plan \.xpui-pricing-card__button:focus-visible \{ outline-color: color-mix\(in srgb, HighlightText calc\(var\(--xpui-pricing-card-lit\) \* 100%\), Highlight\); \}/, "in forced colours the ring is the system's, on every sheet and column");
  const dash = table.match(/__none::before \{([^}]*)\}/)![1]!;
  assert.match(dash, /border-block-start: var\(--xpui-hairline\) solid currentColor/);
  assert.doesNotMatch(dash, /background/, "a border, which forced colours keep");
  assert.doesNotMatch(table, /--xpui-pricing-card-wait/);
});

test("table: a plan the browser checks after the script came (Back), with no change event, is the plan the handle and the demo give", () => {
  const page = fakePage();
  const all = normalizeValues(piece, { layout: "table" } as never);
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const shown = root.querySelectorAll(".xpui-pricing-card__shown input") as (Item & { checked: boolean })[];
  const table = mount(asRoot(root));
  assert.equal(table.plan(), "Medium");
  shown.forEach((radio, at) => (radio.checked = at === 2)); // as Chromium puts the Back button's choice back, under the name the script gave: one group, one checked
  assert.equal(table.plan(), "Large");
  mock.timers.tick(0);
  assert.deepEqual([table.plan(), shown.findIndex((radio) => radio.checked)], ["Large", 2]);
  for (const radio of shown) radio.checked = false;
  assert.equal(table.plan(), "Medium", "none checked: the markup's plan");
  table.destroy();
});
