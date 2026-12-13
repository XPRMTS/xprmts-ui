import assert from "node:assert/strict";
import { test } from "node:test";
import { HAND_ATTRIBUTE, watchPage } from "../src/core/runtime/hand.ts";

/** What the watcher asks of a page: an html element with attributes, a window, and who the event began at. */
function fakePage() {
  const given = new Set<string>();
  const page = Object.assign(new EventTarget(), {
    documentElement: { setAttribute: (name: string) => void given.add(name), removeAttribute: (name: string) => void given.delete(name) },
    defaultView: new EventTarget(),
  });
  let lit = false; // what the browser's own :focus-visible says
  const part = (isTyped = false) => ({ closest: () => (isTyped ? {} : null), matches: () => lit });
  const button = part();
  const field = part(true);
  const event = (type: string, at: object, more: object = {}): Event => {
    const made = Object.assign(new Event(type), { ctrlKey: false, metaKey: false, altKey: false }, more);
    Object.defineProperty(made, "target", { value: at });
    made.composedPath = () => [at as EventTarget];
    return made;
  };
  const tell = (type: string, at: object = button, more: object = {}): void => void page.dispatchEvent(event(type, at, more));
  return {
    page: page as unknown as Document,
    button, field, event,
    press: (at: object = button): void => (tell("pointerdown", at), tell("focusin", at)),
    key: (key: string, more: object = {}, at: object = button): void => tell("keydown", at, { key, ...more }),
    focus: (at: object = button): void => tell("focusin", at),
    leaveWindow: (): void => void page.defaultView.dispatchEvent(new Event("blur")),
    light: (on: boolean): void => void (lit = on),
    isLeftOut: (): boolean => given.has(HAND_ATTRIBUTE),
  };
}

test("after a press there is no ring, whatever key comes then, until one that moves the focus", () => {
  for (const key of ["PrintScreen", "a", "F5", "Control", "Shift", "Escape", "Enter", " "]) {
    const { page, press, key: hit, isLeftOut } = fakePage();
    watchPage(page);
    press();
    hit(key);
    assert.ok(isLeftOut(), key);
    for (const more of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) hit("Tab", more);
    assert.ok(isLeftOut(), "another window, or another page");
    hit("Tab");
    assert.ok(!isLeftOut(), `${key}, then Tab`);
  }
  for (const key of ["ArrowDown", "ArrowLeft", "Home", "End", "PageUp"]) {
    const { page, press, key: hit, isLeftOut } = fakePage();
    watchPage(page);
    press();
    hit(key);
    assert.ok(!isLeftOut(), key);
  }
});

test("somebody who came by key keeps the ring, whatever is pressed then", () => {
  const { page, key, focus, isLeftOut, leaveWindow } = fakePage();
  watchPage(page);
  key("Tab");
  focus();
  for (const pressed of ["PrintScreen", "a", "Escape", "Control"]) key(pressed);
  assert.ok(!isLeftOut());
  leaveWindow();
  focus();
  assert.ok(!isLeftOut(), "back in the window");
});

test("what a script gives the focus to goes with how the person got there", () => {
  const { page, press, key, focus, isLeftOut } = fakePage();
  watchPage(page);
  press();
  focus(); // a panel opened
  assert.ok(isLeftOut(), "opened by mouse");
  key("Escape");
  focus();
  assert.ok(isLeftOut(), "and closed with Escape");
  key("Enter");
  focus();
  assert.ok(!isLeftOut(), "opened by key");
  key("Escape");
  focus();
  assert.ok(!isLeftOut(), "and closed again");
});

test("what is typed into keeps its ring, and letters typed there light none elsewhere", () => {
  const { page, press, field, key, focus, isLeftOut, leaveWindow } = fakePage();
  watchPage(page);
  press(field);
  assert.ok(!isLeftOut());
  key("a", {}, field);
  key("ArrowLeft", {}, field);
  key("Escape", {}, field);
  focus();
  assert.ok(isLeftOut(), "back on its button, which was pressed by hand");
  key("a");
  leaveWindow();
  focus();
  assert.ok(isLeftOut(), "the window gives the focus back");
});

test("several scripts share one watcher, and the last one takes it away", () => {
  const { page, press, event, button, isLeftOut, light } = fakePage();
  const one = watchPage(page);
  const two = watchPage(page);
  press();
  one();
  assert.ok(isLeftOut());
  two();
  assert.ok(!isLeftOut());
  press();
  assert.ok(!isLeftOut(), "nobody listens any more");
  for (const by of [true, false]) {
    light(by);
    const end = watchPage(page, event("focusin", button));
    assert.equal(isLeftOut(), !by, "begun with a focus: as the browser says");
    end();
  }
});
