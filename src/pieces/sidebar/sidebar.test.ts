import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { HERE, mount, TOGGLE } from "./sidebar.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(folded = false, edit = (markup: string) => markup) {
  const page = fakePage();
  const layout: ((records?: object[]) => void)[] = []; // the observers that watch for rows that come, go, hide or show
  Object.assign(page.window, {
    MutationObserver: class { // the copy of the words is written once
      readonly callback: (records?: object[]) => void;
      constructor(callback: (records?: object[]) => void) { this.callback = callback; }
      observe(_: unknown, { attributeFilter }: { attributeFilter?: string[] } = {}): void { if (attributeFilter?.includes("hidden")) layout.push(this.callback); }
      disconnect(): void {}
    },
  });
  const values = normalizeValues(piece, { folded });
  const [root] = page.read(edit(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString())) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const button = root.querySelector("button")!;
  const room = root.querySelector(".xpui-sidebar__room")!;
  const links = root.querySelector(".xpui-sidebar__rows")!.querySelectorAll("a");
  const number = (at: Item, key: string) => parseFloat((at.style as CSSStyleDeclaration).getPropertyValue(`--xpui-sidebar-${key}`));
  const edge = () => number(root, "open");
  const current = () => links.filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.getAttribute("href"));
  /** Which row the highlight is on, the head being 0, and how far it is open. */
  const mark = () => [number(room, "row"), number(room, "lit")] as const;
  const expanded = () => button.getAttribute("aria-expanded");
  const tip = root.querySelector(".xpui-tooltip__plate")!;
  const look = () => [expanded(), edge(), current(), mark(), tip.matches(":popover-open"), tip.textContent];
  const reread = (records?: object[]) => layout.forEach((callback) => callback(records));
  return { page, root, room, button, copy, links, reread, tip, current, mark, edge, expanded, look, use: () => { button.click(); links[2]!.click(); } };
}

test("one press tells the page once, the edge starts at once, and a reversal keeps its speed", () => {
  const { page, root, copy, button, expanded, edge } = open();
  const heard: boolean[] = [];
  page.body.addEventListener(TOGGLE, ((event: CustomEvent) => heard.push(event.detail.folded)) as never);
  page.press("Tab");
  assert.ok(page.active === button);
  page.press(" ");
  page.press(" ", { repeat: true });
  page.press("Enter", { repeat: true });
  assert.deepEqual([expanded(), heard], ["false", [true]]);
  page.frames(2);
  assert.ok(edge() < 1, "nothing is waited for");
  page.frames(5);
  const turning = edge();
  assert.ok(turning > 0 && turning < 1);
  page.press("Enter");
  assert.equal(edge(), turning);
  page.frames(1);
  assert.ok(edge() < turning, "it was still travelling inwards");
  page.frames(90);
  assert.deepEqual([expanded(), edge(), heard, page.waiting()], ["true", 1, [true, false], 0]);
  copy.setFolded(true);
  page.frames(8);
  page.prefersReduced(true);
  assert.deepEqual([edge(), heard.length], [0, 2]);
  copy.destroy();
  page.frames(2);
  assert.deepEqual([expanded(), root.hasAttribute("data-xpui-ready"), page.waiting()], ["true", false, 0]);
});

test("one highlight: open over the row that is pointed at, shut at the page that was chosen, and home again without a choice", () => {
  const { page, root, copy, links, current, mark } = open();
  const heard: string[] = [];
  page.body.addEventListener(HERE, ((event: CustomEvent) => heard.push(event.detail.href)) as never);
  const over = (link: Item) => link.dispatchEvent(Object.assign(new Event("pointerover", { bubbles: true }), { pointerType: "mouse" }));
  const leave = () => root.dispatchEvent(Object.assign(new Event("pointerleave"), { pointerType: "mouse" }));
  const click = (link: Item, ctrlKey = false) => link.dispatchEvent(Object.assign(new Event("click", { bubbles: true, cancelable: true }), { ctrlKey }));
  assert.deepEqual(mark(), [1, 0]);

  over(links[2]!);
  page.frames(90);
  assert.deepEqual([mark(), current()], [[3, 1], ["#artwork"]], "pointing chooses nothing");
  over(links[0]!);
  page.frames(90);
  assert.deepEqual(mark(), [1, 1], "also open over the page it is on");
  over(links[4]!);
  page.frames(90);
  assert.deepEqual(mark(), [5, 1]);
  leave();
  page.frames(90);
  assert.deepEqual([mark(), heard, page.waiting()], [[1, 0], [], 0]);

  over(links[4]!);
  page.frames(90);
  assert.ok(click(links[4]!, true));
  assert.deepEqual(current(), ["#artwork"], "in a new tab nothing changes here");
  assert.ok(click(links[4]!), "the browser can follow the link");
  page.frames(90);
  over(links[4]!);
  page.frames(90);
  assert.deepEqual([mark(), current(), heard], [[5, 0], ["#bin"], ["#bin"]], "shut until another one is pointed at");
  over(links[3]!);
  over(links[4]!);
  page.frames(90);
  assert.deepEqual(mark(), [5, 1]);
  leave();
  copy.setHere("#proofs");
  page.frames(90);
  assert.deepEqual([mark(), current(), heard.length, page.waiting()], [[2, 0], ["#proofs"], 1, 0]);
  Object.assign(page.window, { location: { hash: "#archive" } });
  page.window.dispatchEvent(new Event("hashchange"));
  page.frames(90);
  assert.deepEqual([mark(), current(), heard], [[4, 0], ["#archive"], ["#bin", "#archive"]]);
  copy.destroy();
  assert.deepEqual([current(), page.watching.size], [["#artwork"], 0]);
});

test("the keyboard opens the same highlight, and folded it reads the names", () => {
  const { page, root, button, copy, links, tip, mark } = open(true);
  assert.equal(root.localName, "nav");
  page.press("Tab");
  page.frames(90);
  assert.ok(page.active === button);
  assert.deepEqual(mark(), [0, 1]);
  page.press("Tab");
  page.press("Tab");
  page.frames(90);
  assert.ok(page.active === links[1] && tip.matches(":popover-open"));
  assert.deepEqual([tip.textContent, mark()], ["Proofs", [2, 1]]);
  page.press("Escape");
  page.frames(90);
  assert.ok(!tip.matches(":popover-open"));
  page.press("Tab");
  page.frames(90);
  assert.ok(tip.matches(":popover-open"));
  links[2]!.click();
  page.frames(90);
  assert.deepEqual([tip.matches(":popover-open"), mark()], [false, [3, 0]], "chosen, so the name goes and the highlight shuts");
  page.prefersReduced(true);
  page.click(links[3]!, "touch");
  assert.deepEqual(mark(), [4, 0]);
  copy.destroy();
  assert.equal(page.waiting(), 0);
});

test("folded, the name is always that of the row under the highlight, and it stays away after Escape or a choice", () => {
  const { page, root, copy, links, tip, mark } = open(true);
  const over = (link: Item) => link.dispatchEvent(Object.assign(new Event("pointerover", { bubbles: true }), { pointerType: "mouse" }));
  const isOut = () => tip.matches(":popover-open");
  const names = links.map((link) => link.getAttribute("aria-label"));
  over(links[2]!);
  page.frames(1);
  assert.ok(!isOut(), "the highlight is still on its way there");
  const seen = new Set<string>();
  for (const link of [links[2]!, links[3]!, links[4]!, links[1]!]) {
    over(link);
    for (let i = 0; i < 60; i++) {
      page.frames(1);
      if (!isOut()) continue;
      const [row] = mark();
      const name = names.indexOf(tip.textContent) + 1;
      assert.ok(Math.abs(row - name) < 0.6, `${tip.textContent} at ${row}`);
      seen.add(tip.textContent);
    }
    assert.equal(tip.textContent, link.getAttribute("aria-label"));
  }
  assert.equal(seen.size, 4);
  page.press("Escape");
  page.frames(90);
  over(links[1]!);
  mock.timers.tick(500);
  page.frames(90);
  assert.ok(!isOut(), "not again on the same row");
  over(links[0]!);
  page.frames(90);
  assert.ok(isOut());
  root.dispatchEvent(Object.assign(new Event("pointerleave"), { pointerType: "mouse" }));
  page.frames(90);
  assert.deepEqual([isOut(), page.waiting()], [false, 0]);
  copy.destroy();
  assert.equal(links[0]!.getAttribute("data-xpui-value"), null);
});

test("the highlight counts only rows that are laid out: a hidden row, a hidden list, rows that come and go", () => {
  const rowOf = (_: Item, room: Item) => parseFloat((room.style as CSSStyleDeclaration).getPropertyValue("--xpui-sidebar-row"));
  const lines = (room: Item) => parseFloat((room.style as CSSStyleDeclaration).getPropertyValue("--xpui-sidebar-lines"));
  // Proofs is hidden: Editions is the second row after the head, not the third
  const one = open(false, (markup) => markup.replace(/<li><a([^>]*href="#proofs")/, "<li hidden><a$1"));
  one.links[2]!.click();
  one.page.frames(90);
  assert.deepEqual([one.mark(), one.current()], [[2, 0], ["#editions"]], "a hidden row takes no room");
  one.copy.destroy();

  // the whole Prints list is hidden: Archive is the first row after the head, and the Storage list has no divider above it
  const two = open(false, (markup) => markup.replace(/<ul([^>]*aria-label="Prints")/, "<ul hidden$1"));
  two.links[3]!.click();
  two.page.frames(90);
  assert.deepEqual([two.mark(), Number((two.root.querySelector(".xpui-sidebar__room")!.style as CSSStyleDeclaration).getPropertyValue("--xpui-sidebar-lines"))], [[1, 0], 0], "rows of a hidden list take no room");
  assert.equal(two.root.querySelectorAll("ul")[1]!.classList.contains("xpui-sidebar__list--bare"), true);
  two.copy.destroy();

  // rows hidden, shown, removed and added after mount
  const three = open();
  const room3 = three.root.querySelector(".xpui-sidebar__room")!;
  three.links[3]!.click(); // Archive
  three.page.frames(90);
  assert.equal(three.mark()[0], 4);
  three.links[0]!.parentNode!.setAttribute("hidden", ""); // Artwork goes
  three.reread();
  three.page.frames(90);
  assert.deepEqual([rowOf(three.links[3]!, room3), lines(room3)], [3, 1], "the highlight follows its row up");
  three.links[0]!.parentNode!.removeAttribute("hidden");
  three.reread();
  three.page.frames(90);
  assert.equal(rowOf(three.links[3]!, room3), 4, "and back");
  const list = three.root.querySelector(".xpui-sidebar__list")!;
  const added = three.page.read('<li><a class="xpui-sidebar__link" href="#new">New</a></li>')[0] as Item;
  list.prepend(added);
  three.reread();
  three.page.frames(90);
  assert.equal(rowOf(three.links[3]!, room3), 5, "a row that comes before it pushes it down");
  added.remove();
  three.links[1]!.parentNode!.remove();
  three.reread();
  three.page.frames(90);
  assert.equal(rowOf(three.links[3]!, room3), 3, "a row that goes pulls it up");
  three.copy.destroy();
});

test("only a hash that is one of the links is followed, and with path links no hash is ever a way back to the markup's page", () => {
  const { page, root, copy, links, current, mark } = open(false, (markup) => markup.replace(/href="#/g, 'href="/'));
  const heard: string[] = [];
  page.body.addEventListener(HERE, ((event: CustomEvent) => heard.push(event.detail.href)) as never);
  const hash = (value: string) => { Object.assign(page.window, { location: { hash: value } }); page.window.dispatchEvent(new Event("hashchange")); };
  copy.setHere("/editions"); // the app changed pages itself
  hash("#notes"); // an anchor in the page
  hash(""); // Back from it
  page.frames(90);
  assert.deepEqual([current(), heard, mark()], [["/editions"], [], [3, 0]], "the sidebar stays where the app put it");
  copy.destroy();
  void root; void links;
});

test("Escape is taken only when a name is out, and it comes from in here or from a page with no focus under the pointer", () => {
  const { page, root, copy, links, tip } = open(true);
  const over = (link: Item) => link.dispatchEvent(Object.assign(new Event("pointerover", { bubbles: true }), { pointerType: "mouse" }));
  const out = page.read("<input>")[0] as Item;
  page.body.append(out);
  assert.equal(page.press("Escape").defaultPrevented, false, "no name out");
  over(links[2]!);
  page.frames(90);
  assert.ok(tip.matches(":popover-open"));
  out.focus();
  assert.equal(page.press("Escape").defaultPrevented, false, "the page's own field has Escape, whatever is under the pointer");
  page.frames(90);
  assert.ok(!tip.matches(":popover-open"), "but the name is put away all the same");
  over(links[3]!);
  over(links[2]!);
  page.frames(90);
  assert.ok(tip.matches(":popover-open"));
  out.blur();
  assert.equal(page.press("Escape").defaultPrevented, true, "no focus anywhere: the pointer is on the sidebar");
  page.frames(90);
  assert.ok(!tip.matches(":popover-open"));
  root.dispatchEvent(Object.assign(new Event("pointerleave"), { pointerType: "mouse" }));
  copy.destroy();
});

test("hash links: Back to the start page, which has no hash, moves the sidebar there, and tells the page, but only after one of the links", () => {
  const { page, copy, links, current, mark } = open();
  const heard: string[] = [];
  page.body.addEventListener(HERE, ((event: CustomEvent) => heard.push(event.detail.href)) as never);
  const hash = (value: string) => { Object.assign(page.window, { location: { hash: value } }); page.window.dispatchEvent(new Event("hashchange")); };
  hash("#notes"); // the page's own anchor
  hash(""); // Back from it: nothing of the sidebar's
  links[1]!.click();
  hash("#proofs");
  page.frames(90);
  assert.deepEqual([current(), heard], [["#proofs"], ["#proofs"]]);
  hash(""); // Back to the start page
  page.frames(90);
  assert.deepEqual([current(), heard, mark()], [["#artwork"], ["#proofs", "#artwork"], [1, 0]]);
  hash("");
  assert.deepEqual(heard.length, 2, "and not twice");
  copy.destroy();
});

test("the page hides the current page's own link: the highlight goes with it and comes back with it", () => {
  const { page, room, links, reread, copy } = open();
  const shut = () => room.hasAttribute("data-xpui-nowhere");
  links[0]!.parentNode!.setAttribute("hidden", "");
  reread();
  page.frames(90);
  assert.equal(shut(), true, "no highlight on the next row while the current page has none");
  links[0]!.parentNode!.removeAttribute("hidden");
  reread();
  page.frames(90);
  assert.equal(shut(), false);
  copy.destroy();
});

test("a current link that the markup hides has no highlight from the start", () => {
  const { page, room, copy } = open(false, (markup) => markup.replace(/<li><a([^>]*href="#artwork")/, "<li hidden><a$1"));
  assert.equal(room.hasAttribute("data-xpui-nowhere"), true, "at mount, before any frame");
  page.frames(90);
  assert.equal(room.hasAttribute("data-xpui-nowhere"), true);
  copy.destroy();
  assert.equal(room.hasAttribute("data-xpui-nowhere"), false);
});

test("Tooltip's writes to the style of the list are no news to the layout", () => {
  const { page, root, reread, copy } = open();
  let reads = 0;
  const was = Reflect.get(page.window, "getComputedStyle");
  Object.assign(page.window, { getComputedStyle: (...args: unknown[]) => { reads++; return (was as Function)(...args); } });
  const pages = root.querySelector(".xpui-sidebar__pages")!;
  reread([{ type: "attributes", attributeName: "style", target: pages }]);
  assert.equal(reads, 0);
  reread([{ type: "attributes", attributeName: "style", target: root.querySelector(".xpui-tooltip__plate")! }]);
  assert.equal(reads, 0, "nor are its writes to the plate, or to anything else in the list that is not a row");
  reread([{ type: "attributes", attributeName: "hidden", target: root.querySelector("li")! }]);
  assert.ok(reads > 0, "a row that is hidden is");
  copy.destroy();
});

test("the demo leaves both starting widths as it found them and keeps the visitor's choice", async () => {
  for (const folded of [false, true]) await checkDemo(demo, () => open(folded));
});
