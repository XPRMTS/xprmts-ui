import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage, type FakeElement, type FakePage } from "../../../test/support/page.ts";
import { html, render } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { textLinkMarkup } from "./markup.ts";
import { piece } from "./piece.ts";
import { mount } from "./text-link.ts";

let page: FakePage;
let own: EventTarget;
function freshPage(): void {
  page = openPage();
  own = Object.assign(new EventTarget(), page.html.ownerDocument);
}
beforeEach(() => {
  freshPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

const markup = (values: Record<string, string>): string => render(piece, values, "html");
/** What a screen reader gets: all the text that is not inside the hidden drawing. */
const name = (text: string): string => text.match(/<a [\s\S]*<\/a>/)![0].replace(/<span[^>]*aria-hidden[\s\S]*?<\/svg><\/span>/g, "").replace(/<[^>]+>/g, "");

function open() {
  const root = page.add();
  Object.assign(root, { ownerDocument: own });
  const copy = mount(asRoot(root));
  const tell = (type: string, more: object, on: EventTarget = root): void => {
    on.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, ...more }));
  };
  return { root, copy, tell, state: () => root.getAttribute("data-xpui-state") };
}

test("it is a link with a place to go, without any script, and only leaving the site is said", () => {
  assert.match(markup({}), /<a class="xpui-text-link"[^>]* href="#/);
  assert.equal(name(markup({})), "change the address");
  assert.match(markup({ leads: "away" }), /<a [^>]* href="https:/);
  assert.match(name(markup({ leads: "away" })), /, leaves this site$/);
});

test("the arrow is hidden from a screen reader and cannot fall to a line of its own", () => {
  assert.match(markup({ place: "alone" }), /<\/span><span [^>]*aria-hidden="true">&NoBreak;<svg/);
});

test("the words may hold other elements", () => {
  const words = html`read <code>a &lt; b</code>`;
  assert.match(textLinkMarkup(html`class="xpui-text-link"`, { words, href: "#", leads: "here" }).toString(), /__words">read <code>a &lt; b<\/code><\/span>/);
});

test("a press raises the block and lets it sink, with mouse, finger and Enter", () => {
  const { root, tell, state } = open();
  assert.equal(state(), "rest");
  tell("pointerdown", {});
  assert.equal(state(), "held");
  mock.timers.tick(200);
  const now = performance.now();
  mock.method(performance, "now", () => now + 200);
  tell("pointerup", {}, own);
  assert.equal(state(), "rest");
  mock.restoreAll();
  root.dispatchEvent(Object.defineProperty(Object.assign(new Event("keydown"), { key: "Enter", repeat: false }), "target", { value: root }));
  assert.equal(state(), "held");
});

test("a short tap is seen, and a finger that scrolls away shows nothing", () => {
  const { tell, state } = open();
  tell("pointerdown", { pointerType: "touch" });
  assert.equal(state(), "rest", "it may be about to scroll");
  tell("pointercancel", { pointerType: "touch" }, own);
  mock.timers.tick(500);
  assert.equal(state(), "rest");
  tell("pointerdown", { pointerType: "touch" });
  tell("pointerup", { pointerType: "touch" }, own);
  assert.equal(state(), "held", "let go already, and still seen");
  mock.timers.tick(500);
  assert.equal(state(), "rest");
});

const sheet = readCss(readFileSync(new URL("text-link.css", import.meta.url), "utf8"));

test("the line is one piece at all times: it only grows, and everything that comes or goes is eased", () => {
  const sizes = sheet.declarations.filter(({ property, rule }) => property === "background-size" && rule.prelude.includes("__words"));
  assert.equal(sizes.length, 3, "near, under a pointer, pressed");
  for (const { value } of sizes) assert.ok(value.endsWith("calc(100% - 2 * var(--xpui-text-link-past)) calc(var(--xpui-text-link-thick) * 1.5)"), value);
  const eased = sheet.declarations.find(({ property, rule }) => property === "transition" && rule.prelude === ".xpui-text-link__words");
  assert.match(eased!.value, /background-size .* color /);
});

test("from code it can be shown as under a pointer and as pressed, and late calls do nothing", () => {
  const { copy, state } = open();
  copy.point();
  assert.equal(state(), "near");
  copy.press();
  assert.equal(state(), "held");
  copy.release();
  assert.equal(state(), "near");
  copy.press();
  copy.reset();
  assert.equal(state(), "rest");
  copy.press();
  copy.destroy();
  for (const call of [copy.point, copy.press, copy.release, copy.reset]) call();
  assert.equal(state(), null);
});

test("mounting twice is mounting once, and it can be mounted again", () => {
  const { root, copy, state } = open();
  assert.ok(mount(asRoot(root)) === copy);
  copy.destroy();
  assert.ok(mount(asRoot(root)) !== copy);
  assert.equal(state(), "rest");
});

/** The stylesheet eases it. Here it takes three steps to where it is going. */
function eased(root: FakeElement): () => string {
  let shown = root.getAttribute("data-xpui-state");
  root.observers.add(() => {
    const to = root.getAttribute("data-xpui-state");
    if (to === shown) return;
    const from = shown;
    [50, 100, 150].forEach((ms, i) => setTimeout(() => root.getAttribute("data-xpui-state") === to && (shown = i === 2 ? to : `${from} to ${to}, ${i}`), ms));
  });
  return () => String(shown);
}

test("its demo can be stopped anywhere, and leaves the link at rest", async () => {
  await checkDemo(demo, () => {
    freshPage();
    const { root, copy } = open();
    return { page, copy, look: eased(root) };
  });
});
