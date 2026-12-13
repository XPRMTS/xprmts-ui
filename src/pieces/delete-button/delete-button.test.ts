import assert from "node:assert/strict";
import { mock, test, type TestContext } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { GONE, mount } from "./delete-button.ts";
import { demo } from "./demo.ts";
import { deleteInside } from "./markup.ts";

function open() {
  const page = openPage();
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument);
  const part = (more: object = {}): FakeElement => Object.assign(new FakeElement(own), { querySelectorAll: () => [], append() {}, replaceChildren() {}, cloneNode: () => undefined, ...more });
  const button = Object.assign(new FakeElement(own, {}, page.html), { matches: () => false });
  Object.assign(button.children, { ".xpui-button__block": part(), ".xpui-button__slice": part(), ".xpui-button__words": part({ children: [] }) });
  const root = new FakeElement(own, {}, page.html);
  Object.assign(root.children, { ".xpui-delete-button__button": button, ".xpui-delete-button__said": part(), ".xpui-delete-button__ask": part({ textContent: "Delete for good?" }) });
  Object.assign(root, { closest: (selector: string) => (selector === "[data-xpui-thing]" ? null : FakeElement.prototype.closest.call(root, selector)) }); // it stands alone
  const copy = mount(asRoot(root));
  let deleted = 0;
  root.addEventListener("click", () => void deleted++);
  return {
    page, copy, button,
    destroy: copy.destroy,
    asks: (): boolean => root.hasAttribute("data-xpui-asks"),
    deleted: (): number => deleted,
    press: (at: number): void => void root.dispatchEvent(Object.defineProperty(new Event("click", { cancelable: true }), "timeStamp", { value: at })),
    tell: (type: string, more: object): boolean => root.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), more)),
  };
}

test("the first press only asks, the second one reaches the page, and neither a double click nor a held Enter does", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const one = open();
  one.press(1000);
  assert.ok(one.asks());
  one.press(1200);
  assert.equal(one.deleted(), 0, "the second half of a double click");
  assert.ok(!one.tell("keydown", { key: "Enter", repeat: true }), "a key that is held down presses nothing");
  one.press(1500);
  assert.equal(one.deleted(), 0, "a third one in a row");
  one.press(2000);
  assert.equal(one.deleted(), 1);
  t.mock.timers.tick(1);
  assert.ok(!one.asks(), "a page that does nothing with it has its button back");
  one.destroy();
});

test("Escape, moving the mouse away, leaving it and 4 seconds put it back, and a finger that lifts does not", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const one = open();
  const ways = [(): unknown => one.tell("keydown", { key: "Escape" }), () => one.tell("pointerleave", { pointerType: "mouse" }), () => one.tell("focusout", {}), () => mock.timers.tick(4000)];
  for (const [i, leave] of ways.entries()) {
    one.press(i * 10_000);
    one.tell("pointerleave", { pointerType: "touch" });
    assert.ok(one.asks());
    leave();
    assert.ok(!one.asks(), `way ${i + 1}`);
  }
  assert.equal(one.deleted(), 0);
  one.destroy();
  mock.timers.reset();
});

test("from the question it goes straight to the work, and Delete is not to be seen in between", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const one = open();
  const state = (): string | null => one.button.getAttribute("data-xpui-state");
  one.press(1000);
  one.press(2000);
  one.copy.setWorking(true);
  one.tell("pointerleave", { pointerType: "mouse" });
  for (let ms = 0; ms < 5000; ms += 50) {
    assert.ok(one.asks(), `${ms}ms after the second press`);
    t.mock.timers.tick(50);
  }
  assert.equal(state(), "working");
  one.copy.fail();
  assert.deepEqual([state(), one.asks()], ["failed", false]);
  one.destroy();
});

test("after \"Try again\" the question stands alone", () => {
  const one = open();
  one.copy.fail();
  assert.equal(one.button.getAttribute("data-xpui-state"), "failed");
  one.press(1000);
  assert.ok(one.asks());
  assert.equal(one.button.getAttribute("data-xpui-state"), null);
  one.destroy();
});

test("its demo can be stopped anywhere, and leaves the button at rest", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  await checkDemo(demo, () => {
    const { page, copy, button, asks, press } = open();
    const state = (): string | null => button.getAttribute("data-xpui-state");
    // how far the colour has run while it says that it is done is tested at the button
    const look = (): unknown => [state(), button.getAttribute("aria-busy"), asks(), state() === "done" ? Math.round(Number(button.style.properties.get("--xpui-button-share")) * 20) : (button.style.properties.get("--xpui-button-breath") ?? "0")];
    return {
      page, copy, look,
      use() {
        press(1000);
        press(3000);
      },
    };
  });
  mock.timers.reset();
});

// ---- the thing around it

/** Three things in a list, each 60 high. A thing that is not displayed leaves no room. */
function list(t: TestContext, { still = false } = {}) {
  const page = fakePage();
  const row = (name: string): string => `<li data-xpui-thing=""><b>${name}</b><span class="xpui-delete-button">${deleteInside({ label: "Delete", ask: "Delete for good?" })}</span></li>`;
  const [ul] = page.read(`<ul>${["One", "Two", "Three"].map(row).join("")}</ul>`) as [Item];
  page.body.append(ul);
  if (still) ul.setAttribute("data-xpui-motion", "reduced");
  const rows = ul.querySelectorAll("li");
  const isIn = (one: Item): boolean => !one.hasAttribute("hidden") && !["none"].includes((one.style as unknown as CSSStyleDeclaration).getPropertyValue("display"));
  for (const one of rows) one.getBoundingClientRect = () => {
    const top = rows.slice(0, rows.indexOf(one)).filter(isIn).length * 60;
    return { left: 0, top, width: 300, height: 60, right: 300, bottom: top + 60 };
  };
  ul.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: rows.filter(isIn).length * 60, right: 300, bottom: 0 });
  const written = (item: Item): string[] => [...(item.style as unknown as { properties: Map<string, string> }).properties.keys()];
  const copies = rows.map((one) => mount(asRoot(one.querySelector(".xpui-delete-button")!)));
  const gone: Item[] = [];
  page.body.addEventListener(GONE, ((event: CustomEvent<{ thing: Item }>) => gone.push(event.detail.thing)) as never);
  return {
    page, ul, rows, copies, gone, written,
    clean: (): boolean => [ul, ...rows].every((one) => written(one).length === 0 && !one.hasAttribute("data-xpui-goes")) && ul.querySelector(".xpui-delete-button__cover") === null,
    async later(steps = 40) {
      for (let i = 0; i < steps; i++) {
        t.mock.timers.tick(50);
        page.frames(3);
        await new Promise(setImmediate);
      }
    },
  };
}

test("the whole thing goes, what is around moves up, and the focus goes on to the next thing and to no button", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const its = list(t);
  its.rows[1]!.querySelector("button")!.focus();
  its.copies[1]!.done();
  await its.later(6);
  assert.ok(its.rows[1]!.hasAttribute("data-xpui-goes"));
  await its.later();
  assert.deepEqual([its.rows.map((one) => one.hasAttribute("hidden")), its.gone.length, its.clean()], [[false, true, false], 1, true]);
  assert.ok(its.page.active === its.rows[2] && its.gone[0] === its.rows[1]);
  its.copies[2]!.done();
  await its.later();
  assert.ok(its.page.active === its.rows[0], "the last one hands over to the one before");
  its.copies[0]!.done();
  await its.later();
  assert.ok(its.page.active === its.ul, "and the only one to the list");
  its.copies[1]!.reset();
  assert.deepEqual([its.rows[1]!.hasAttribute("hidden"), its.clean()], [false, true]);
});

test("two in one list go one after the other, and ended in the middle it stays as it was", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const its = list(t);
  its.copies[0]!.done();
  its.copies[2]!.done();
  await its.later(5);
  assert.deepEqual(its.rows.map((one) => one.hasAttribute("data-xpui-goes")), [true, false, false]);
  await its.later(60);
  assert.deepEqual([its.rows.map((one) => one.hasAttribute("hidden")), its.gone.length, its.clean()], [[true, false, true], 2, true]);

  const other = list(t);
  other.copies[1]!.done();
  await other.later(7);
  other.copies[1]!.destroy();
  await other.later();
  assert.deepEqual([other.rows[1]!.hasAttribute("hidden"), other.gone.length, other.clean()], [false, 0, true]);
});

test("called back in the middle it is there again, and the next one in the list can still go", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const its = list(t);
  its.copies[0]!.done();
  await its.later(9);
  its.copies[0]!.reset();
  await its.later();
  assert.deepEqual([its.rows[0]!.hasAttribute("hidden"), its.gone.length, its.clean()], [false, 0, true]);
  its.copies[1]!.done();
  await its.later();
  assert.deepEqual([its.rows[1]!.hasAttribute("hidden"), its.gone.length, its.clean()], [true, 1, true]);
});

test("taken off the page in the middle, it is no trouble for the next one in the list", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const its = list(t);
  its.copies[0]!.done();
  await its.later(2);
  assert.ok(its.rows[0]!.hasAttribute("data-xpui-goes"));
  (its.rows[0] as unknown as Element).remove();
  await its.later();
  its.copies[1]!.done();
  await its.later();
  assert.deepEqual([its.rows[1]!.hasAttribute("hidden"), its.clean()], [true, true]);
});

test("with less movement it says so in its place, long enough to read, and then it is gone", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const its = list(t, { still: true });
  its.copies[0]!.done();
  await its.later(10);
  assert.equal(its.ul.querySelector(".xpui-delete-button__cover")?.textContent, "Deleted");
  assert.deepEqual([its.written(its.rows[1]!), its.rows[0]!.hasAttribute("hidden")], [[], false]);
  await its.later(15);
  assert.deepEqual([its.rows[0]!.hasAttribute("hidden"), its.gone.length, its.clean()], [true, 1, true]);
});
