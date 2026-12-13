import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { isInside, readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { createLayer } from "../../behaviours/dismiss.ts";
import { attributes, html } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo, demoFor } from "./demo.ts";
import { ANSWER, mount, TOGGLE } from "./dialog.ts";
import { fakePage, type Item, type Page } from "./fake-page.ts";
import { mountDialogs } from "./inside.ts";
import { dialogMarkup } from "./markup.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

/** A button, the dialog with its own markup, and another button after it. */
function open(values: object = {}, page: Page = fakePage(), early: (panel: Item, root: Item) => void = () => {}) {
  const [root] = page.read(markup(values)) as [Item];
  const [before, after] = page.read("<button>Before</button><button>After</button>") as [Item, Item];
  page.body.append(before, root, after);
  early(root.querySelector("dialog")!, root);
  const find = (part: string): Item => root.querySelector(`.xpui-dialog__${part}`)!;
  const [opener, panel, no, yes, field, body] = ["opener", "window", "no", "yes", "field", "body"].map(find) as [Item, Item, Item, Item, Item, Item];
  panel.box = { left: 300, top: 300, width: 384, height: 181 };
  const copy = mount(asRoot(root));
  const told: (boolean | string)[][] = [];
  root.addEventListener(TOGGLE, (({ detail }: CustomEvent) => told.push(detail.open ? [true] : [false, detail.reason])) as never);
  const number = (name: string): number => Number((panel.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-dialog-${name}`));
  return {
    page, root, opener, panel, no, yes, field, body, before, after, copy, told, number,
    /** Lets every wait and every movement come to its end. */
    settle(): void {
      for (let i = 0; i < 60; i++) {
        mock.timers.tick(20);
        page.frames(1, 20);
      }
    },
    isOver: () => panel.matches(":modal"),
    isSeen: () => panel.checkVisibility(),
    where: () => [panel.matches(":modal"), panel.matches(":popover-open"), panel.inert],
    look: () => [number("open"), number("veil"), panel.open, panel.inert, panel.getAttribute("popover"), yes.getAttribute("data-xpui-state"), no.disabled, panel.checkVisibility() && Number((yes.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-button-breath")), body.textContent, field?.value],
    answers: (reply: (detail: { value?: string }) => void) => root.addEventListener(ANSWER, (({ detail }: CustomEvent) => reply(detail)) as never),
  };
}

test("a press opens it over the page with the focus on the harmless answer, and Escape brings it back, by mouse and by key", () => {
  for (const key of ["mouse", "Enter", " "]) {
    const { page, opener, panel, no, told, settle, isOver, isSeen, number } = open();
    if (key === "mouse") page.click(opener);
    else {
      opener.focus();
      page.press(key);
    }
    assert.ok(isOver());
    assert.equal(page.active, no);
    page.press("Escape"); // at once, before a frame has passed
    assert.ok(!isOver(), "the page is live again at once");
    assert.equal(page.active, opener);
    assert.ok(isSeen(), "and the dialog is seen leaving");
    assert.ok(!page.press("Escape").defaultPrevented, "the next Escape is the page's");
    settle();
    assert.deepEqual([isSeen(), panel.inert, panel.getAttribute("popover"), number("open"), page.waiting()], [false, false, null, 0, 0]);
    assert.deepEqual(told, [[true], [false, "escape"]]);
  }
});

test("it starts on the answer that does it where nothing is lost, and in a field, with what stands there selected", () => {
  const plain = open({ loses: false });
  plain.page.click(plain.opener);
  assert.equal(plain.page.active, plain.yes);
  const field = open({ holds: "field" });
  field.page.click(field.opener);
  assert.equal(field.page.active, field.field);
  assert.equal(field.page.selected, field.field);
});

test("the marker on its field is measured again once it has its full size", () => {
  const { page, opener, field, number, settle } = open({ holds: "field" });
  Object.assign(field, { selectionStart: 3, selectionEnd: 3, scrollLeft: 0, scrollTop: 0 });
  field.setAttribute("type", "text"); // what a browser says without one
  const own = page.document as unknown as Document;
  const make = own.createElement.bind(own) as (name: string) => HTMLElement;
  const at: number[] = [];
  Object.assign(own, {
    createElement: (name: string) => Object.assign(make(name), { attachShadow: () => ({ append() {} }) }),
    createRange: () => (at.push(number("open")), { setStart() {}, setEnd() {}, getClientRects: () => [{ left: 30, top: 0 }] }),
  });
  const styleOf = (page.window as unknown as { getComputedStyle(of: Item): object }).getComputedStyle;
  Object.assign(page.window, { requestAnimationFrame, getComputedStyle: (of: Item) => ({ ...styleOf(of), borderTopLeftRadius: "12px" }) });
  page.click(opener);
  settle();
  assert.ok(at[0]! < 1, "the focus comes first");
  assert.equal(at.at(-1), 1);
  assert.ok(at.filter((open) => open === 1).length === 1, "once, and not in every frame");
});

test("it says what it is: an alertdialog that has to be answered, a dialog with a field or where a press beside it closes", () => {
  const standing = open({ stands: true });
  assert.equal(standing.panel.getAttribute("role"), null, "on the page it is one among others");
  standing.page.click(standing.no);
  standing.settle();
  standing.page.click(standing.opener);
  assert.equal(standing.panel.getAttribute("role"), "alertdialog");
  for (const [values, role] of [[{}, "alertdialog"], [{ holds: "field" }, null], [{ outside: true }, null], [{ holds: "long", outside: true }, null]] as const) {
    const { page, root, opener, panel } = open(values);
    assert.equal(panel.getAttribute("role"), role, "in the markup");
    page.click(opener);
    assert.equal(panel.getAttribute("role"), role, "and opened");
    assert.equal(page.document.getElementById(panel.getAttribute("aria-labelledby")!), root.querySelector(".xpui-dialog__title"));
    const about = panel.getAttribute("aria-describedby");
    if (about !== null) assert.equal(page.document.getElementById(about), root.querySelector(".xpui-dialog__text"));
  }
});

test("'Keep it' closes it, and an answer tells the page and closes it", () => {
  const { page, opener, no, yes, told, settle, isSeen, answers } = open();
  let heard = 0;
  answers(() => heard++);
  page.click(opener);
  page.click(no);
  assert.deepEqual([heard, page.active], [0, opener]);
  settle();
  page.click(opener);
  page.click(yes);
  assert.equal(heard, 1);
  settle();
  assert.deepEqual([isSeen(), page.active], [false, opener]);
  assert.deepEqual(told, [[true], [false, "cancel"], [true], [false, "answer"]]);
});

test("an answer that takes time keeps it open: no second press, no other answer, no Escape", () => {
  const { page, root, opener, panel, no, yes, copy, settle, isOver, answers } = open();
  let heard = 0;
  answers(() => {
    heard++;
    copy.setWorking(true);
  });
  page.click(opener);
  page.click(yes);
  settle();
  assert.ok(isOver());
  assert.deepEqual([yes.getAttribute("data-xpui-state"), no.disabled], ["working", true]);
  assert.equal(root.querySelector(".xpui-dialog__said")!.textContent, "Deleting");
  yes.focus();
  assert.ok(page.press("Escape").defaultPrevented, "or the browser would close it");
  page.click(yes);
  page.press("Enter");
  page.clickOn(panel, 1, { clientX: 10, clientY: 10 });
  assert.ok(isOver());
  assert.ok(!panel.hasAttribute("data-xpui-nods"));
  assert.equal(heard, 1);
  copy.done();
  assert.ok(isOver(), "the last word is read first");
  assert.equal(yes.getAttribute("data-xpui-state"), "done");
  settle();
  assert.ok(!isOver());
  assert.deepEqual([yes.getAttribute("data-xpui-state"), no.disabled], [null, false], "and it opens fresh");
});

test("work that fails leaves it open with 'Try again', and it can be answered either way", () => {
  const { page, root, opener, no, yes, copy, settle, isOver, answers } = open();
  answers(() => copy.setWorking(true));
  page.click(opener);
  page.click(yes);
  settle();
  copy.fail("The project is still exporting.");
  settle();
  assert.ok(isOver());
  assert.deepEqual([yes.getAttribute("data-xpui-state"), no.disabled], ["failed", false]);
  assert.equal(root.querySelector(".xpui-dialog__said")!.textContent, "The project is still exporting.");
  page.click(yes);
  assert.ok(isOver());
  copy.fail();
  assert.equal(root.querySelector(".xpui-dialog__said")!.textContent, "Try again");
  page.press("Escape");
  settle();
  assert.deepEqual([isOver(), yes.getAttribute("data-xpui-state")], [false, null]);
});

test("a listener that says no at once keeps it open, with fail() and with preventDefault()", () => {
  const refuses = open();
  refuses.answers(() => refuses.copy.fail());
  refuses.page.click(refuses.opener);
  refuses.page.click(refuses.yes);
  refuses.settle();
  assert.ok(refuses.isOver());
  const prevents = open();
  prevents.root.addEventListener(ANSWER, ((event: Event) => event.preventDefault()) as never);
  prevents.page.click(prevents.opener);
  prevents.page.click(prevents.yes);
  prevents.settle();
  assert.ok(prevents.isOver());
});

test("news of work that is over does nothing to a closed dialog, nor to a destroyed one", () => {
  const { page, opener, yes, copy, settle, look, answers } = open();
  answers(() => copy.setWorking(true));
  page.click(opener);
  page.click(yes);
  copy.close();
  settle();
  const closed = look();
  copy.done();
  copy.fail("Too late");
  copy.setWorking(true);
  settle();
  assert.deepEqual(look(), closed);
  copy.destroy();
  copy.done();
  copy.open();
  settle();
  assert.deepEqual(page.waiting(), 0);
});

test("a field: Enter answers with what was typed, left empty it says what is missing, and 'Cancel' takes back what was typed", () => {
  const { page, root, opener, no, yes, field, settle, isOver, answers } = open({ holds: "field" });
  const heard: unknown[] = [];
  answers(({ value }) => heard.push(value));
  const wrong = root.querySelector(".xpui-dialog__wrong span")!;
  page.click(opener);
  field.value = "  ";
  page.click(yes); // with the mouse, which takes the focus off the field

  assert.deepEqual([isOver(), heard.length], [true, 0]);
  assert.deepEqual([field.getAttribute("aria-invalid"), wrong.textContent, page.active], ["true", "A project needs a name", field]);
  assert.equal(page.document.getElementById(field.getAttribute("aria-describedby")!), root.querySelector(".xpui-dialog__wrong"));
  field.value = " Website 2027 ";
  field.dispatchEvent(new Event("input", { bubbles: true }));
  assert.deepEqual([field.getAttribute("aria-invalid"), field.getAttribute("aria-describedby")], [null, null]);
  page.press("Enter");
  assert.deepEqual(heard, ["Website 2027"]);
  settle();
  assert.equal(field.value, " Website 2027 ", "what was answered stays");
  page.click(opener);
  field.value = "Never mind";
  page.click(no);
  settle();
  assert.equal(field.value, " Website 2027 ");
});

test("what is wrong with a field stands over it, and typing takes it and 'Try again' away", () => {
  const { page, root, opener, yes, field, copy, settle, answers } = open({ holds: "field" });
  answers(() => copy.setWorking(true));
  page.click(opener);
  page.press("Enter");
  assert.ok(field.readOnly, "what is being saved can't change");
  copy.fail("There is a project with that name");
  settle();
  assert.deepEqual([root.querySelector(".xpui-dialog__wrong span")!.textContent, page.active, field.readOnly], ["There is a project with that name", field, false]);
  assert.equal(yes.getAttribute("data-xpui-state"), "failed");
  field.dispatchEvent(new Event("input", { bubbles: true }));
  assert.deepEqual([yes.getAttribute("data-xpui-state"), field.getAttribute("aria-invalid")], [null, null]);
});

test("a press beside it: it nods and stays, or closes where that is allowed", (t) => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const stays = open();
  stays.page.click(stays.opener);
  stays.page.pointer("pointerdown", stays.panel, { clientX: 10, clientY: 10 });
  stays.page.clickOn(stays.panel, 1, { clientX: 10, clientY: 10 });
  assert.ok(stays.isOver() && stays.panel.hasAttribute("data-xpui-nods"));
  stays.panel.dispatchEvent(new Event("animationend"));
  assert.ok(!stays.panel.hasAttribute("data-xpui-nods"));
  stays.page.clickOn(stays.panel, 1, { clientX: 400, clientY: 400 });
  assert.ok(!stays.panel.hasAttribute("data-xpui-nods"), "not for a press on the dialog itself");

  const closes = open({ outside: true });
  closes.page.click(closes.opener);
  now += 600; // later than the second press of a double click
  closes.page.pointer("pointerdown", closes.panel, { clientX: 400, clientY: 400 });
  assert.ok(closes.isOver());
  closes.page.pointer("pointerdown", closes.panel, { clientX: 10, clientY: 10 });
  assert.deepEqual([closes.isOver(), closes.told.at(-1)], [false, [false, "outside"]]);
});

test("open, close, open again: each time from where it is, and only the last one counts", () => {
  for (const frames of [0, 1, 3, 6, 12]) {
    const { page, opener, no, settle, isOver, number } = open();
    const pass = (): void => {
      for (let i = 0; i < frames; i++) {
        mock.timers.tick(16);
        page.frames(1);
      }
    };
    page.click(opener);
    pass();
    page.press("Escape");
    pass();
    const at = number("open");
    page.press("Enter");
    assert.ok(isOver());
    assert.equal(number("open"), at, "it goes on from there");
    assert.equal(page.active, no);
    settle();
    assert.deepEqual([isOver(), number("open"), number("veil"), page.waiting()], [true, 1, 1, 0]);
  }
});

test("with less movement it stands at once and is gone at once", () => {
  const { page, opener, isOver, isSeen, number } = open();
  page.prefersReduced(true);
  page.click(opener);
  assert.deepEqual([isOver(), number("open"), page.waiting()], [true, 1, 0]);
  page.press("Escape");
  mock.timers.tick(0);
  assert.deepEqual([isSeen(), page.waiting()], [false, 0]);
});

test("Enter that is held down does not go on to press the answer", () => {
  const { page, opener, isOver } = open();
  opener.focus();
  page.press("Enter");
  assert.ok(page.press("Enter", { repeat: true }).defaultPrevented);
  assert.ok(isOver());
});

test("a page that closes it with the browser's own call is noticed", async () => {
  const { page, opener, panel, copy, told, settle, isSeen } = open();
  page.click(opener);
  copy.setWorking(true);
  panel.close();
  await Promise.resolve();
  assert.deepEqual([copy.isOpen, told.at(-1)], [false, [false, "call"]]);
  settle();
  assert.deepEqual([isSeen(), page.active], [false, opener]);
});

test("a phone's keyboard leaves it the middle of what can be seen, and a page that is pinched larger does not move it", () => {
  const { page, opener, panel, settle } = open({ holds: "field" });
  const seen = (page.window as unknown as { visualViewport: EventTarget & { height: number; offsetTop: number; scale: number } }).visualViewport;
  const given = (): string[] => ["above", "room"].map((name) => (panel.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-dialog-${name}`));
  page.click(opener);
  assert.deepEqual(given(), ["", ""]);
  Object.assign(seen, { height: 420, offsetTop: 60 });
  seen.dispatchEvent(new Event("resize"));
  assert.deepEqual(given(), ["60px", "420px"]);
  seen.scale = 2;
  seen.dispatchEvent(new Event("scroll"));
  assert.deepEqual(given(), ["", ""]);
  page.press("Escape");
  settle();
  assert.equal(page.watching.size, 0);
});

test("contents that scroll take the keyboard", () => {
  const { page, opener, panel, body } = open({ holds: "long" });
  page.click(opener);
  assert.ok(!body.hasAttribute("tabindex"));
  Object.defineProperty(body, "scrollHeight", { get: () => 900 });
  for (const { told } of page.watching) told([]);
  assert.deepEqual([body.getAttribute("tabindex"), body.getAttribute("role"), body.getAttribute("aria-labelledby")], ["0", "group", panel.getAttribute("aria-labelledby")]);
});

test("standing open it takes no focus and no layer; answered, its button is there, and opens it over the page", () => {
  const { page, root, opener, panel, no, before, told, settle, where, isSeen, copy } = open({ stands: true });
  assert.ok(copy.isOpen);
  assert.deepEqual([page.active, where(), root.querySelector("[autofocus]")], [undefined, [false, false, false], null]);
  before.focus();
  assert.ok(!page.press("Escape").defaultPrevented, "Escape is not for it");
  page.click(no);
  assert.equal(page.active, opener);
  settle();
  assert.deepEqual([isSeen(), panel.inert], [false, false]);
  assert.ok((root.style as unknown as CSSStyleDeclaration).getPropertyValue("height"), "its room stays");
  page.press("Enter");
  assert.deepEqual([where(), page.active], [[true, false, false], no]);
  page.press("Escape");
  settle();
  copy.open();
  assert.deepEqual([where(), panel.open, page.active], [[false, false, false], true, opener], "a script unfolds it in its place, and leaves the focus");
  no.focus();
  page.press("Escape");
  assert.deepEqual(told.at(-1), [false, "escape"], "with the focus in it, Escape is for it");
});

test("opened by the browser before the script was there, it is properly open: over the page, with Escape, and with what was typed", () => {
  for (const native of [(panel: Item) => panel.showModal(), (panel: Item) => panel.setAttribute("open", "")]) {
    for (const values of [{ holds: "field" }, { holds: "field", stands: true }]) {
      if ("stands" in values && native.toString().includes("setAttribute")) continue; // that is how it stands there
      const { page, opener, field, copy, number, settle, isOver, isSeen } = open(values, fakePage(), (panel) => {
        panel.removeAttribute("open");
        native(panel);
        panel.querySelector("input")!.value = "Typed early";
      });
      assert.deepEqual([isOver(), copy.isOpen, number("open"), number("veil"), page.active, field.value], [true, true, 1, 1, field, "Typed early"]);
      page.press("Escape");
      settle();
      assert.deepEqual([isSeen(), copy.isOpen, field.value], [false, false, "Website relaunch"]);
      page.click(opener);
      assert.ok(isOver());
    }
  }
});

test("closed by the browser before the script was there, one that stood open is closed, and its button opens it", () => {
  const { page, opener, copy, number, isSeen, isOver } = open({ stands: true }, fakePage(), (panel) => panel.close());
  assert.deepEqual([copy.isOpen, isSeen(), number("open")], [false, false, 0]);
  page.click(opener);
  assert.ok(isOver());
});

test("Escape and at once Tab: the focus goes on in the page, never into the dialog that is leaving", () => {
  for (const values of [{}, { stands: true }]) {
    const { page, opener, panel, after, copy, isSeen } = open(values);
    if (copy.isOpen) page.click(root(panel, "no")), page.frames(3);
    if (!("stands" in values)) {
      page.click(opener);
      page.press("Escape");
    }
    assert.ok(isSeen());
    assert.equal(page.active, opener);
    page.press("Tab");
    assert.equal(page.active, after);
    page.press("Tab", { shiftKey: true });
    assert.equal(page.active, opener);
  }
});
const root = (panel: Item, part: string): Item => panel.querySelector(`.xpui-dialog__${part}`)!;

test("a copy that is put in front of another and mounted later leaves it its own ids and its own name", () => {
  const page = fakePage();
  const first = open({}, page);
  const [second] = page.read(markup({ holds: "field" })) as [Item];
  page.body.prepend(second);
  mount(asRoot(second));
  for (const one of [first.root, second]) {
    const panel = one.querySelector("dialog")!;
    const title = one.querySelector(".xpui-dialog__title")!;
    assert.equal(panel.getAttribute("aria-labelledby"), title.id);
    assert.equal(page.document.getElementById(title.id), title);
    assert.equal(page.document.getElementById(panel.id), panel);
  }
});

test("Escape that an input method has taken is not for the dialog, over the page or in its place", () => {
  for (const stands of [false, true]) {
    const { page, opener, field, copy } = open({ holds: "field", stands });
    if (stands) field.focus();
    else page.click(opener);
    for (const typing of [{ isComposing: true }, { keyCode: 229 }]) {
      assert.ok(!page.press("Escape", typing).defaultPrevented);
      assert.ok(copy.isOpen);
    }
    page.press("Escape");
    assert.ok(!copy.isOpen);
  }
});

test("two copies on a page have ids of their own, and one dialog can open from another", () => {
  const page = fakePage();
  const first = open({ holds: "field" }, page);
  const second = open({ holds: "field" }, page);
  const ids = [...page.document.inside()].filter(({ id }) => id).map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const { root, field } of [first, second]) assert.equal(page.document.getElementById(root.querySelector("label")!.getAttribute("for")!), field);
  page.click(first.opener);
  first.body.append(second.root);
  second.copy.open();
  assert.ok(first.isOver() && second.isOver());
  page.press("Escape");
  assert.ok(first.isOver() && !second.isOver(), "one for each press");
});

test("a dialog that opens over another one, beside it in the page or inside it: each answers only for itself", async () => {
  const typed = (first: ReturnType<typeof open>): void => {
    first.page.click(first.opener);
    first.field.value = "Half typed";
  };
  for (const isInside of [false, true]) {
    for (const ends of ["no", "yes", "Escape"] as const) {
      const page = fakePage();
      const first = open({ holds: "field" }, page);
      const second = open({ loses: false, outside: true }, page);
      let heard = 0;
      first.answers(() => heard++);
      typed(first);
      if (isInside) first.body.append(second.root);
      second.copy.open();
      assert.ok(first.isOver() && second.isOver(), "both are open");
      if (ends === "Escape") page.press("Escape");
      else page.click(second[ends]);
      await Promise.resolve();
      second.settle();
      assert.deepEqual([first.copy.isOpen, first.isOver(), second.isOver(), first.field.value, heard, first.told], [true, true, false, "Half typed", 0, [[true]]]);
      assert.ok(first.panel.contains(page.active!), "the focus is back in the first one");
      page.click(first.yes);
      assert.deepEqual([first.copy.isOpen, heard], [false, 1]);
    }
  }
});

test("closed around another one, it closes that one as well", () => {
  const page = fakePage();
  const first = open({}, page);
  const second = open({}, page);
  first.copy.open();
  first.body.append(second.root);
  second.copy.open();
  first.copy.close();
  assert.ok(!first.copy.isOpen && !second.copy.isOpen);
});

test("what closes a popover inside it does not close the dialog", () => {
  const { page, opener, body, copy, field } = open({ holds: "field" });
  const [menu] = page.read('<div popover="auto"><button data-xpui-close="">Close</button></div><button data-xpui-close="">Close</button>') as [Item];
  body.append(menu);
  page.click(opener);
  field.value = "Half typed";
  page.click(menu.querySelector("button")!);
  assert.deepEqual([copy.isOpen, field.value], [true, "Half typed"]);
  const [own] = page.read('<button data-xpui-close="">Close</button>') as [Item];
  body.append(own);
  page.click(own);
  assert.ok(!copy.isOpen);
});

test("opened later by the browser's own means, it is taken over and properly open", async () => {
  const { page, panel, no, copy, told, settle, isOver, number } = open();
  panel.showModal();
  await Promise.resolve();
  assert.deepEqual([isOver(), copy.isOpen, number("open"), number("veil"), page.active, told], [true, true, 1, 1, no, [[true]]]);
  page.press("Escape");
  settle();
  assert.deepEqual([copy.isOpen, isOver(), page.modals.length], [false, false, 0]);
});

test("the page's own fields in it have to be right as well before it counts as answered", () => {
  const { page, opener, yes, field, body, copy, answers } = open({ holds: "field" });
  const [other] = page.read('<input name="owner" required="">') as [Item];
  body.append(other);
  let heard = 0;
  answers(() => heard++);
  page.click(opener);
  page.click(yes);
  assert.deepEqual([copy.isOpen, heard, page.active], [true, 0, other]);
  other.value = "Design team";
  assert.ok(field.value);
  page.click(yes);
  assert.deepEqual([copy.isOpen, heard], [false, 1]);
});

test("without a field, what went wrong stands in the dialog and is read out, until it is tried again", () => {
  const { page, root, opener, panel, yes, copy, answers } = open();
  answers(() => copy.setWorking(true));
  page.click(opener);
  page.click(yes);
  copy.fail("That did not work. Nothing has changed.");
  assert.ok(panel.hasAttribute("data-xpui-wrong"));
  for (const part of ["wrong span", "said"]) assert.equal(root.querySelector(`.xpui-dialog__${part}`)!.textContent, "That did not work. Nothing has changed.");
  page.click(yes);
  assert.ok(!panel.hasAttribute("data-xpui-wrong"));
});

test("its button has gone, is off or is hidden when it closes: the focus goes to what is there in its place", () => {
  const ways = { gone: (at: Item) => at.remove(), off: (at: Item) => void (at.disabled = true), hidden: (at: Item) => at.setAttribute("hidden", "") };
  for (const [how, happens] of Object.entries(ways)) {
    const page = fakePage();
    const [list] = page.read("<main><h1>Projects</h1><ul><li><button>Delete one</button></li><li><button>Delete two</button></li></ul></main>") as [Item];
    page.body.append(list);
    const one = open({}, page);
    const [first, second] = [...list.querySelectorAll("button")] as [Item, Item];
    first.focus();
    one.copy.open();
    happens(how === "gone" ? first.parentNode! : first);
    one.opener.setAttribute("hidden", "");
    page.click(one.yes);
    one.settle();
    assert.equal(page.active, second, how);
  }
  const page = fakePage();
  const [list] = page.read("<main><h1>Projects</h1><p>Nothing here</p></main>") as [Item];
  const last = open({}, page);
  page.body.append(list);
  page.click(last.opener);
  for (const at of [last.before, last.after, last.opener]) at.remove();
  page.click(last.yes);
  assert.equal(page.active, list.querySelector("h1"), "or else to the heading");
});

test("open from the start and without a button of its own, it closes and the focus goes to a sensible place in the page", () => {
  const page = fakePage();
  const [main] = page.read("<main><h1>Projects</h1><p>Website relaunch</p><section></section></main>") as [Item];
  page.body.append(main);
  const { root, opener, no, copy, settle } = open({ stands: true }, page);
  root.remove();
  opener.remove();
  main.querySelector("section")!.append(root);
  page.click(no);
  settle();
  assert.deepEqual([copy.isOpen, page.active], [false, main.querySelector("h1")]);
  page.active!.blur();
  assert.ok(!main.querySelector("h1")!.hasAttribute("tabindex"), "and nothing is left on it");
});

test("opened by a script while nothing had the focus, it closes and leaves the focus alone", () => {
  const { page, copy, panel, settle, isSeen } = open({}, fakePage(), (_, root) => root.querySelector(".xpui-dialog__opener")!.remove());
  copy.open();
  assert.ok(panel.contains(page.active!));
  page.press("Escape");
  settle();
  assert.ok(!isSeen());
  assert.ok(!page.active || page.active === page.body, "no button elsewhere in the page has been given it");
});

test("one that stands inside another before either is mounted keeps its own parts", () => {
  const page = fakePage();
  const [inner] = page.read(markup({ holds: "field" })) as [Item];
  const { root, opener, panel, copy, answers } = open({}, page, (_, root) => root.querySelector(".xpui-dialog__body")!.prepend(inner));
  const own = (part: string): Item => root.querySelectorAll(`.xpui-dialog__${part}`).find((at) => at.closest(".xpui-dialog") === root)!;
  let heard = 0;
  answers(() => heard++);
  page.click(opener);
  assert.equal(panel.getAttribute("role"), "alertdialog");
  assert.ok(page.active === own("no"), "the focus is on its own harmless answer");
  page.click(own("yes"));
  assert.deepEqual([heard, copy.isOpen], [1, false]);
});

test("news of work from an earlier opening does nothing to the next one", () => {
  const { page, opener, yes, copy, settle, answers } = open();
  answers(() => copy.setWorking(true));
  page.click(opener);
  page.click(yes);
  copy.close();
  settle();
  page.click(opener);
  copy.setWorking(true, 0.8);
  copy.fail("Too late");
  copy.done();
  settle();
  assert.deepEqual([copy.isOpen, yes.getAttribute("data-xpui-state")], [true, null]);
});

test("after its last word nothing brings back what was typed over", () => {
  const { page, opener, yes, no, field, copy, settle, answers } = open({ holds: "field" });
  answers(() => copy.setWorking(true));
  page.click(opener);
  field.value = "Website 2027";
  page.click(yes);
  copy.done();
  copy.setWorking(false); // as in a `finally`
  assert.ok(no.disabled);
  copy.close();
  settle();
  assert.equal(field.value, "Website 2027");
});

test("taken out of the page while it is open, it closes without an error", () => {
  const { page, root, opener, copy, settle } = open();
  page.click(opener);
  root.remove();
  copy.close();
  settle();
  assert.deepEqual([copy.isOpen, page.waiting()], [false, 0]);
});

test("asked to open while it or what holds it is hidden, it stays shut: a modal nobody sees would lock the page", async () => {
  const hides: [string, (parts: { root: Item; panel: Item }) => void][] = [
    ["its root", ({ root }) => root.setAttribute("hidden", "")],
    ["its window", ({ panel }) => panel.setAttribute("hidden", "")],
  ];
  for (const [what, hide] of hides) {
    for (const how of ["the page calls showModal()", "a script calls open()", "its button is pressed"]) {
      const { page, root, panel, opener, copy, told, settle, isOver } = open();
      const html = page.document.querySelector("html")!;
      hide({ root, panel });
      if (how.startsWith("the page")) panel.showModal();
      else if (how.startsWith("a script")) copy.open();
      else page.click(opener);
      await Promise.resolve();
      settle();
      const why = `${what} is hidden and ${how}`;
      assert.deepEqual([copy.isOpen, isOver(), panel.open, page.modals.length, html.getAttribute("data-xpui-behind"), told], [false, false, false, 0, null, []], why);
      root.removeAttribute("hidden");
      panel.removeAttribute("hidden");
      copy.open();
      assert.deepEqual([copy.isOpen, isOver()], [true, true], `${why}, and it opens as soon as it can be seen`);
    }
  }
});

test("moved in the page while it is open, it is no longer modal: it closes as a script would, and lets go of everything", async () => {
  const moves: [string, (parts: { page: Page; root: Item; panel: Item }) => void][] = [
    ["its root", ({ page, root }) => page.body.append(root)],
    ["its window", ({ page, panel }) => page.body.append(panel)],
    ["what holds it", ({ page, root }) => { const [wrap] = page.read("<div></div>") as [Item]; page.body.append(wrap); wrap.append(root); }],
  ];
  for (const [what, move] of moves) {
    const { page, root, panel, opener, copy, told, settle, isOver } = open();
    const html = page.document.querySelector("html")!;
    page.click(opener);
    assert.ok(isOver());
    move({ page, root, panel });
    await Promise.resolve();
    await Promise.resolve();
    assert.deepEqual([copy.isOpen, isOver(), page.modals.length, html.getAttribute("data-xpui-behind"), told], [false, false, 0, null, [[true], [false, "call"]]], `${what} is moved`);
    settle();
    assert.deepEqual([page.waiting(), page.watching.size], [0, 0], `${what} is moved, and nothing keeps running`);
    page.body.append(root); // wherever it stands now, it can be opened again
    copy.open();
    assert.deepEqual([copy.isOpen, isOver()], [true, true]);
  }
});

test("moved inside a shadow tree while it is open, it is heard there, and closes like any other move", async () => {
  const { page, root, opener, copy, told, settle, isOver } = open();
  const shadow = Object.assign((page.read("<div></div>") as [Item])[0], { host: page.body });
  (root as { getRootNode: () => unknown }).getRootNode = () => shadow;
  page.click(opener);
  assert.ok(isOver());
  page.document.observers.clear(); // a move in a shadow tree never reaches the document
  root.remove();
  for (const hear of [...shadow.observers]) hear("#taken-out", root);
  await Promise.resolve();
  assert.deepEqual([copy.isOpen, isOver(), page.modals.length, told], [false, false, 0, [[true], [false, "call"]]]);
  settle();
  assert.deepEqual([page.waiting(), page.watching.size, shadow.observers.size], [0, 0, 0]);
});

test("what is open inside it, such as a menu, has Escape first", () => {
  const { page, opener, panel, body, settle, isOver } = open();
  page.click(opener);
  const [menu] = page.read("<div><button>Rename</button></div>") as [Item];
  body.append(menu);
  const life = new AbortController();
  const layer = createLayer({ panel: asRoot(menu), opener: asRoot(body), signal: life.signal }, { close: () => layer.closed() });
  layer.open();
  menu.querySelector("button")!.focus();
  page.press("Escape");
  assert.ok(!layer.isOpen && isOver());
  page.press("Escape");
  settle();
  assert.ok(!panel.checkVisibility());
});

test("inside another piece it is mounted by that piece, and ends with it", () => {
  const page = fakePage();
  const [around] = page.read(html`<div>${dialogMarkup({ title: "Leave this page?", yes: "Leave", loses: false, className: "xpui-form__leave" })}</div>`.toString()) as [Item];
  page.body.append(around);
  const life = new AbortController();
  mountDialogs(asRoot(around), life.signal);
  const root = around.querySelector(".xpui-dialog")!;
  assert.equal(root.className, "xpui-dialog xpui-form__leave");
  const copy = mount(asRoot(root));
  copy.open();
  assert.equal(page.active, root.querySelector(".xpui-dialog__yes"), "with one answer that has the focus");
  life.abort();
  assert.ok(!root.querySelector("dialog")!.checkVisibility());
});

test("destroy, also while it is open or on its way, puts the markup back and leaves nothing running", () => {
  for (const values of [{}, { holds: "field", loses: false }, { stands: true }]) {
    for (const frames of [undefined, 0, 4, 200]) {
      for (const closes of [false, true]) {
        const page = fakePage();
        const { root, opener, panel, field, copy } = open(values, page);
        if (frames !== undefined) {
          if (copy.isOpen) copy.close(), page.frames(5);
          page.click(opener);
          copy.setWorking(true);
          page.frames(frames);
          if (closes) copy.close(), mock.timers.tick(20), page.frames(frames);
        }
        copy.destroy();
        mock.timers.tick(5000);
        page.frames(3);
        const all = (of: Item): object[] => [of, ...of.inside()].map((at) => [at.localName, at.className, Object.fromEntries([...at.given].filter(([name, value]) => name !== "class" && value !== undefined).sort())]);
        for (const copied of root.querySelectorAll(".xpui-button__slice")) copied.replaceChildren();
        assert.deepEqual(all(root), all(page.read(markup(values))[0]!));
        const inline = [root, ...root.inside()].flatMap((at) => [...(at.style as unknown as { properties: Map<string, string> }).properties.keys()]);
        assert.deepEqual([inline, page.waiting(), page.watching.size, page.modals.length], [[], 0, 0, 0]);
        assert.deepEqual([root, ...root.inside()].flatMap((at) => at.listeners.map(({ type }) => type)).filter((type) => type !== TOGGLE), []);
        page.click(opener);
        assert.ok(!panel.matches(":modal"));
        if (field) assert.equal(field.value, "Website relaunch");
      }
    }
  }
});

test("the demos end at rest, over the page and in their own place", async () => {
  const opened = (values: object) => () => {
    const { page, root, copy, look, opener, yes, no } = open(values);
    return { page, copy, look, speaks: () => root.querySelector(".xpui-dialog__said")!.textContent, use: () => (copy.isOpen || page.click(opener), page.frames(60), page.click(no.disabled ? no : yes)) };
  };
  await checkDemo(demo, opened({}));
  await checkDemo(demoFor({ stands: true }), opened({ stands: true }));
});

const sheet = readCss(readFileSync(new URL("dialog.css", import.meta.url), "utf8")).declarations;
/** What the stylesheet says for exactly this selector, or inside this at-rule. */
const styled = (selector: string, property: string, within?: RegExp): string | undefined =>
  sheet.findLast((one) => one.property === property && one.rule.prelude.replace(/\s+/g, " ") === selector && (within ? isInside(one.rule, within) : !isInside(one.rule, /./)))?.value;

test("the page behind it can't scroll and keeps the room of its scrollbar, only while it is modal", () => {
  assert.equal(styled(":root[data-xpui-behind]", "overflow"), "hidden");
  assert.equal(styled(':root[data-xpui-behind="gutter"]', "scrollbar-gutter"), "stable");
  const { page, opener, settle } = open();
  const html = page.document.querySelector("html")!;
  const behind = (): string | null => html.getAttribute("data-xpui-behind");
  Object.defineProperty(html, "clientWidth", { get: () => 985 });
  page.click(opener);
  assert.equal(behind(), "gutter", "this page has one");
  page.press("Escape");
  assert.equal(behind(), null, "it is free as soon as the dialog begins to go");
  settle();
  Object.defineProperty(html, "clientWidth", { get: () => 1000 });
  page.click(opener);
  assert.equal(behind(), "", "and this one has none: room for it would be a jump too");
  settle();
  const gone = open();
  gone.page.click(gone.opener);
  gone.copy.destroy(); // the page is left while it is open
  assert.equal(gone.page.document.querySelector("html")!.getAttribute("data-xpui-behind"), null);
});

test("what the stylesheet promises: one surface with even room, the veil, the order of stacked answers, the kept line, and nothing hidden", () => {
  assert.equal(styled(".xpui-dialog__window::backdrop", "background"), "color-mix(in srgb, var(--xpui-ground) 80%, transparent)");
  assert.equal(styled(".xpui-dialog__window::backdrop", "opacity"), "var(--xpui-dialog-veil)");
  assert.equal(styled(".xpui-dialog__form", "background"), "var(--xpui-surface)", "one surface under everything");
  assert.equal(styled(".xpui-dialog__window", "--xpui-dialog-in"), "calc(var(--xpui-space-1) * 5)");
  const [, side, below] = styled(".xpui-dialog__form", "padding")!.split(/(?<=\)) (?=calc)/);
  assert.equal(side, below, "the same left, right and below the answers");
  assert.equal(styled(".xpui-dialog__answers", "gap"), "var(--xpui-space-2)");
  assert.equal(styled(".xpui-dialog__answers", "flex-wrap"), "wrap-reverse", "the harmless one is written first, and stands last");
  assert.equal(styled(".xpui-dialog .xpui-dialog__answers > *", "flex"), "1 0 max-content", "no wording is ever squeezed");
  assert.equal(styled(".xpui-dialog__wrong", "visibility"), "hidden", "it keeps its room");
  assert.equal(styled(".xpui-dialog__window[data-xpui-wrong] .xpui-dialog__wrong", "visibility"), "visible");
  const yes = (given: object): string => dialogMarkup({ title: "Go on?", yes: "Go on", ...given }).toString().match(/<button[^>]*xpui-dialog__yes[^>]*>/)![0];
  const switches = (tag: string): boolean[] => ['data-xpui-slice="none"', 'data-xpui-tone="trouble"'].map((one) => tag.includes(one));
  assert.deepEqual([{ no: "Keep it" }, { no: "Not now", loses: false }, {}, { loses: false }].map((given) => switches(yes(given))), [[true, true], [true, false], [false, true], [false, false]], "no slice in a pair, and trouble only where something is lost");
  assert.equal(styled(".xpui-dialog__body", "overflow"), "auto");
  assert.equal(styled(".xpui-dialog__field", "font")?.includes("16px"), true, "smaller, and an iPhone zooms the page into it");
  assert.equal(styled(".xpui-dialog[hidden]", "display"), "none");
  const hides = sheet.filter(({ property, value, rule }) => ((property === "visibility" && value === "hidden") || (property === "display" && value === "none")) && /window(?!.*(?:::before|opener))/.test(rule.prelude));
  assert.deepEqual(hides.map(({ rule }) => rule.prelude), [], "a browser takes the focus off what is hidden");
});

test("the markup names everything, starts the focus where it does no harm, and works with the browser's own means", () => {
  const { panel, opener, no, yes, root } = open({}, fakePage(), (early, one) => {
    const button = one.querySelector(".xpui-dialog__opener")!;
    assert.equal(early.getAttribute("aria-labelledby"), one.querySelector(".xpui-dialog__title")!.id);
    assert.deepEqual([button.getAttribute("command"), button.getAttribute("commandfor")], ["show-modal", early.id]);
    const keep = one.querySelector(".xpui-dialog__no")!;
    assert.deepEqual([keep.getAttribute("command"), keep.getAttribute("commandfor"), keep.hasAttribute("autofocus")], ["close", early.id, true]);
    assert.deepEqual([one.querySelector("form")!.getAttribute("method"), one.querySelector(".xpui-dialog__yes")!.getAttribute("type")], ["dialog", "submit"]);
  });
  assert.equal(opener.getAttribute("aria-haspopup"), "dialog");
  assert.deepEqual([opener.hasAttribute("command"), no.hasAttribute("command")], [false, false], "with the script only one of them opens and closes it");
  assert.equal(root.querySelector(".xpui-dialog__said")!.getAttribute("role"), "status");
  assert.ok(panel.contains(root.querySelector(".xpui-dialog__said")), "around an open dialog the page is silent");
  assert.ok([...panel.inside()].indexOf(no) < [...panel.inside()].indexOf(yes));
  for (const [given, first] of [[{ no: "Keep it" }, "no"], [{ no: "Not now", loses: false }, "yes"], [{}, "yes"], [{ no: "Cancel", field: { label: "Name" } }, "field"], [{ no: "Keep it", stands: true }, undefined]] as const) {
    const text = dialogMarkup({ title: "Delete?", yes: "Delete", ...given }).toString();
    assert.equal(text.match(/<[^>]* autofocus=""/)?.[0].match(/xpui-dialog__(no|yes|field)/)?.[1], first);
  }
  const outer = dialogMarkup({ title: "Leave?", yes: "Leave", loses: false, outside: true, answers: "stack", stands: true }).toString();
  for (const written of ['data-xpui-loses="false"', 'data-xpui-outside="true"', 'data-xpui-answers="stack"', 'data-xpui-stands="true"', ' open=""']) assert.ok(outer.includes(written), written);
  assert.ok(!/ data-xpui=/.test(outer), "no script mounts it but the piece around it");
});
