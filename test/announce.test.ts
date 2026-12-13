import assert from "node:assert/strict";
import { beforeEach, test, type TestContext } from "node:test";
import { announce, prepareAnnounce } from "../src/behaviours/announce.ts";
import { Named } from "./support/page.ts";

/** As much of an element as a live region needs. Whether it is read out, only a screen reader can say. */
class Item extends Named {
  readonly nodeType = 1;
  readonly attributes = new Map<string, string>();
  readonly style = {};
  children: Item[] = [];
  parentNode: Item | undefined;
  textContent = "";
  modal = false;

  get ownerDocument(): object {
    return page;
  }
  getRootNode(): object {
    return page;
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  matches(): boolean {
    return this.modal;
  }
  append(item: Item): void {
    item.remove();
    item.parentNode = this;
    this.children.push(item);
  }
  remove(): undefined {
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((one) => one !== this);
    this.parentNode = undefined;
  }
}

let page: { body: Item; activeElement: Item; createElement(): Item; querySelectorAll(): Item[] };
beforeEach(() => {
  const body = new Item();
  const modals = (item: Item): Item[] => [...(item.modal ? [item] : []), ...item.children.flatMap(modals)];
  page = { body, activeElement: body, createElement: () => new Item(), querySelectorAll: () => modals(body) };
});

const add = (parent = page.body): Item => {
  const item = new Item();
  parent.append(item);
  return item;
};
const asElement = (item: Item): HTMLElement => item as unknown as HTMLElement;
const regionsIn = (item: Item): Item[] => item.children.filter((one) => one.attributes.has("aria-live"));
const words = (item = page.body): string[][] => regionsIn(item).map((one) => one.children.map(({ textContent }) => textContent));

function prepared() {
  const root = add();
  const life = new AbortController();
  prepareAnnounce({ root: asElement(root), signal: life.signal });
  return { root, life, say: (text: string) => announce(asElement(root), text) };
}
const clock = (t: TestContext) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  return (ms: number): void => t.mock.timers.tick(ms);
};

test("the region is there before its first words, and it is one for every piece", (t) => {
  const tick = clock(t);
  const one = prepared();
  prepared();
  assert.deepEqual(words(), [[]]);
  assert.equal(regionsIn(page.body)[0]!.attributes.get("aria-live"), "polite");
  one.say("Saved");
  assert.deepEqual(words(), [[]]);
  tick(100);
  assert.deepEqual(words(), [["Saved"]]);
});

test("without being prepared, the region still comes first and the words after it, and then it goes", (t) => {
  const tick = clock(t);
  announce(asElement(add()), "Saved");
  assert.deepEqual(words(), [[]]);
  tick(100);
  assert.deepEqual(words(), [["Saved"]]);
  tick(7000);
  assert.deepEqual(words(), []);
});

test("the same words twice are two lines, and so are two pieces at once", (t) => {
  const tick = clock(t);
  const one = prepared();
  const two = prepared();
  one.say("Saved");
  two.say("Copied");
  tick(100);
  one.say("Saved");
  tick(100);
  assert.deepEqual(words(), [["Saved", "Copied", "Saved"]]);
});

test("old words are cleared, each in its own time", (t) => {
  const tick = clock(t);
  const { say } = prepared();
  say("First");
  tick(100);
  tick(6000);
  say("Second");
  tick(100);
  tick(900);
  assert.deepEqual(words(), [["Second"]]);
  tick(7000);
  assert.deepEqual(words(), [[]]);
});

test("two separately loaded copies of this file share the region", async (t) => {
  const again = new URL("../src/behaviours/announce.ts?again", import.meta.url).href;
  const other = (await import(again)) as { announce: typeof announce };
  assert.notEqual(other.announce, announce);
  const tick = clock(t);
  prepared().say("One");
  other.announce(asElement(add()), "Two");
  tick(100);
  assert.deepEqual(words(), [["One", "Two"]]);
});

test("a piece that ends takes its words along, and the last one the region", (t) => {
  const tick = clock(t);
  const one = prepared();
  const two = prepared();
  announce(asElement(add(one.root)), "One"); // from an element in the piece
  two.say("Two");
  tick(100);
  one.say("Too late");
  one.life.abort();
  tick(100);
  assert.deepEqual(words(), [["Two"]]);
  two.life.abort();
  assert.deepEqual(words(), []);
  tick(10000);
  assert.deepEqual(words(), []);
});

test("words that were about to be said wait again when the region moves", (t) => {
  const tick = clock(t);
  const { say } = prepared();
  const dialog = add();
  say("First");
  tick(90);
  dialog.modal = true;
  page.activeElement = dialog;
  say("Second");
  tick(10);
  assert.deepEqual(words(dialog), [[]]);
  tick(90);
  assert.deepEqual(words(dialog), [["First", "Second"]]);
});

test("a toast outside is read out while a dialog is open and nothing has the focus", (t) => {
  const tick = clock(t);
  const toast = prepared();
  const below = add();
  const above = add();
  below.modal = above.modal = true;
  page.activeElement = page.body; // the row that had it was deleted
  toast.say("Deleted");
  tick(100);
  assert.deepEqual([words(), words(below), words(above)], [[], [], [["Deleted"]]]);
});

test("while a modal dialog is open it speaks in there, also when the dialog comes or goes in between", (t) => {
  const tick = clock(t);
  const { say } = prepared();
  const dialog = add();
  const button = add(dialog);
  say("Opened");
  dialog.modal = true;
  page.activeElement = button;
  tick(100);
  assert.deepEqual([words(), words(dialog)], [[], [[]]], "in its new place first, without words");
  tick(100);
  assert.deepEqual(words(dialog), [["Opened"]]);
  say("Deleted");
  dialog.modal = false;
  page.activeElement = page.body;
  tick(100);
  tick(100);
  assert.deepEqual([words(), words(dialog)], [[["Deleted"]], []], "and what was read in there is not read again");
});
