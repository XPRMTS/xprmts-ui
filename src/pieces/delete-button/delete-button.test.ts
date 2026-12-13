import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument } from "../../../test/support/page.ts";
import { mount } from "./delete-button.ts";
import { demo } from "./demo.ts";

function open() {
  const page = openPage();
  const own: FakeDocument = Object.assign(new EventTarget(), page.html.ownerDocument);
  const part = (more: object = {}): FakeElement => Object.assign(new FakeElement(own), { querySelectorAll: () => [], append() {}, replaceChildren() {}, cloneNode: () => undefined, ...more });
  const button = Object.assign(new FakeElement(own, {}, page.html), { matches: () => false });
  Object.assign(button.children, { ".xpui-button__block": part(), ".xpui-button__slice": part(), ".xpui-button__words": part({ children: [] }) });
  const root = new FakeElement(own, {}, page.html);
  Object.assign(root.children, { ".xpui-delete-button__button": button, ".xpui-delete-button__said": part(), ".xpui-delete-button__ask": part({ textContent: "Delete for good?" }) });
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

test("the first press only asks, the second one reaches the page, and neither a double click nor a held Enter does", () => {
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
  assert.ok(!one.asks());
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
    const look = (): unknown => [state(), button.getAttribute("aria-busy"), asks(), state() === "done" || (button.style.properties.get("--xpui-button-breath") ?? "0")];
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
