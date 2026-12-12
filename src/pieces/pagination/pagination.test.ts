import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { figures, nearest } from "./figures.ts";
import { mount, type PaginationOptions } from "./pagination.ts";
import { piece } from "./piece.ts";

class Part extends FakeElement {
  value = "";
  textContent = "";
  readonly inside: Part[] = [];
  readonly rolls: Part[] = [];
  rolled = Promise.withResolvers<void>();
  remove = (): void => {};
  select(): void {}
  append(...parts: Part[]): void {
    this.inside.push(...parts);
  }
  after(roll: Part): void {
    roll.remove = () => void this.rolls.splice(this.rolls.indexOf(roll), 1);
    this.rolls.push(roll);
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.setAttribute(name, "");
  }
  getAnimations(): object[] {
    return [{ finished: this.rolled.promise }];
  }
}

let page: FakePage;
let root: Part;
let field: Part;
let said: Part;
let back: Part;
let on: Part;
let sent: number[];
beforeEach(() => {
  page = openPage();
  const own = page.html.ownerDocument as FakeDocument & { createElement?: () => Part };
  own.createElement = () => new Part(own);
  root = new Part(own, {}, page.html);
  [field, said, back, on] = [1, 2, 3, 4].map(() => new Part(own, {}, root)) as [Part, Part, Part, Part];
  Object.assign(root.children, {
    ".xpui-pagination__page": field,
    ".xpui-pagination__said": said,
    'button[value="-1"]': back,
    'button[value="1"]': on,
  });
  sent = [];
  root.addEventListener("xpui-pagination-change", (event) => sent.push((event as CustomEvent<{ page: number }>).detail.page));
});

const open = (options: Partial<PaginationOptions> = {}): ReturnType<typeof mount> => mount(asRoot(root), options);
const submit = (submitter: Part | null): Event => {
  const event = Object.assign(new Event("submit", { cancelable: true }), { submitter });
  root.dispatchEvent(event);
  return event;
};
const type = (text: string): void => {
  field.value = text;
  submit(null);
};
const key = (name: string): void => void field.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: name }));

test("the arrows step, announce it and tell the page, and the form is not sent", () => {
  open();
  assert.ok(submit(on).defaultPrevented);
  assert.deepEqual([field.value, said.textContent], ["08", "Page 8 of 24"]);
  submit(back);
  submit(back);
  assert.deepEqual(sent, [8, 7, 6]);
});

test("a typed number goes straight there, out of range to the nearest end, and no number nowhere", () => {
  open();
  for (const [typed, shown] of [["12", "12"], ["99", "24"], ["0", "01"], ["-5", "01"], ["abc", "01"], ["", "01"], ["3.7", "03"]] as const) {
    type(typed);
    assert.equal(field.value, shown, typed);
  }
  assert.deepEqual(sent, [12, 24, 1, 3]);
});

test("at an end the arrow says so, and pressing it changes nothing", () => {
  open({ page: 24 });
  assert.deepEqual([back, on].map((button) => button.getAttribute("aria-disabled")), ["false", "true"]);
  submit(on);
  assert.deepEqual([field.value, sent, said.textContent], ["24", [], ""]);
});

test("in the field, up and down step and Escape puts the number back", () => {
  open();
  key("ArrowUp");
  key("ArrowUp");
  key("ArrowDown");
  assert.equal(field.value, "08");
  field.value = "19";
  key("Escape");
  assert.equal(field.value, "08");
  assert.deepEqual(sent, [8, 9, 8]);
});

test("only the figures that change roll, the last one first, and the field is itself again afterwards", async () => {
  open({ page: 9 });
  submit(on);
  const roll = field.rolls[0]!;
  assert.deepEqual(roll.inside.map((figure) => [figure.getAttribute("data-xpui-old"), figure.textContent]), [["0", "1"], ["9", "0"]]);
  assert.deepEqual(roll.inside.map((figure) => figure.style.properties.get("--xpui-pagination-i")), ["1", "0"]);
  roll.rolled.resolve();
  await new Promise(setImmediate);
  assert.deepEqual([field.rolls.length, field.hasAttribute("data-xpui-rolling")], [0, false]);
  submit(on);
  assert.equal(field.rolls[0]!.inside[0]!.getAttribute("data-xpui-old"), null);
});

test("with reduced motion the number changes and nothing rolls", () => {
  page.prefersReduced(true);
  open();
  submit(on);
  assert.deepEqual([field.value, field.rolls.length], ["08", 0]);
});

test("destroy ends a roll and stops listening", () => {
  const copy = open();
  submit(on);
  copy.destroy();
  assert.equal(field.rolls.length, 0);
  submit(on);
  assert.deepEqual(sent, [8]);
});

test("what the markup shows is what the module would show, also past the last page", () => {
  assert.match(render(piece, { page: 99, pages: 12 }, "html"), /value="12"[^>]*aria-label="Page, 1 to 12"/);
  assert.match(render(piece, { page: 1, zeros: false }, "html"), /value="1" autocomplete/);
  assert.equal(figures(7, 240, true), "007");
  assert.equal(nearest("1e9", 240, 4), 1);
});
