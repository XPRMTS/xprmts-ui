import assert from "node:assert/strict";
import { test } from "node:test";
import { HAND_ATTRIBUTE, homeOf, watchPage } from "../src/core/runtime/hand.ts";

/** What the watcher asks of a page: a window, who the event began at, and what stands above that, with attributes. */
function fakePage() {
  const given = new Set<string>();
  const above = { setAttribute: (name: string) => void given.add(name), removeAttribute: (name: string) => void given.delete(name), closest: () => null };
  const page = Object.assign(new EventTarget(), { defaultView: new EventTarget() });
  let lit = false; // what the browser's own :focus-visible says
  const part = (isTyped = false) => ({ parentElement: above, closest: (asked: string) => (isTyped && asked.startsWith("textarea") ? {} : null), matches: () => lit });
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

test("a focusin that a script sends from the document itself changes nothing", async () => {
  const { page, press, focus, isLeftOut } = fakePage();
  watchPage(page);
  press();
  focus(page);
  assert.ok(isLeftOut());
  await new Promise(setImmediate); // an error in a listener is told only after it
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

/** One element in another, outermost first; a name that begins with "xpui-" is a piece. Gives each by its name. */
function nest(...names: string[]) {
  const made: Record<string, Element> = {};
  let parentElement: Element | null = null;
  for (const name of names) {
    const is = (asked: string): boolean => asked.split(", ").some((one) => one === name || one === `[${name}]` || (one === ":has(main)" && names.indexOf("main") > names.indexOf(name)) || (one === "[data-xpui]" && name.startsWith("xpui-")));
    const above: Element | null = parentElement;
    const given = new Set<string>();
    const element: object = {
      parentElement: above,
      closest: (asked: string): Element | null => (is(asked) ? (element as unknown as Element) : (above?.closest(asked) ?? null)),
      matches: (asked: string) => is(asked),
      getRootNode: () => ({}),
      setAttribute: (attribute: string) => void given.add(attribute),
      removeAttribute: (attribute: string) => void given.delete(attribute),
      hasAttribute: (attribute: string) => given.has(attribute),
    };
    parentElement = made[name] = element as unknown as Element;
  }
  return made;
}

test("it stands right above the whole piece, never higher, and in a dialog or a panel on that", () => {
  const isHome = (home: string, ...names: string[]): void => {
    const made = nest(...names);
    assert.equal(homeOf(made[names.at(-1)!]!), made[home], names.join(" > "));
  };
  isHome("div", "html", "body", "div", "xpui-button");
  isHome("div", "html", "body", "div", "xpui-card", "p", "xpui-button", "span"); // the card may draw the ring around itself
  isHome("dialog", "html", "body", "dialog", "xpui-button");
  isHome("popover", "html", "xpui-menu", "popover", "button");
  isHome("p", "html", "body", "p", "label", "input"); // no piece, but its label has the ring
  isHome("p", "html", "body", "p", "a");
});

test("in a shadow root it stands on the outermost host: the page's stylesheet reaches no further, and a focus inside is not told", () => {
  const page = nest("html", "body", "div", "xpui-card");
  const inCard = nest("div", "xpui-button", "span"); // in the card's shadow root, deeper than its top
  const inButton = nest("xpui-switch", "input"); // and in one inside that
  const into = (made: Record<string, Element>, host: Element): void => {
    for (const one of Object.values(made)) Object.assign(one, { getRootNode: () => ({ host }) });
  };
  into(inCard, page["xpui-card"]!);
  into(inButton, inCard["xpui-button"]!);
  assert.equal(homeOf(inCard["span"]!), page["xpui-card"]);
  assert.equal(homeOf(inCard["div"]!), page["xpui-card"], "what is no piece too");
  assert.equal(homeOf(inButton["input"]!), page["xpui-card"]);
});

test("a browser without :has still finds what holds the page", () => {
  const page = Object.assign(new EventTarget(), { defaultView: new EventTarget() });
  watchPage(page as unknown as Document);
  const made = nest("html", "body", "main", "div", "xpui-button");
  for (const name of ["html", "body", "main"]) {
    const was = made[name]!.matches.bind(made[name]);
    Object.assign(made[name]!, {
      matches: (asked: string) => (asked.includes(":has") ? assert.fail(new SyntaxError("not a valid selector")) : was(asked)),
      querySelector: (asked: string) => (asked === "main" && name !== "main" ? made["main"] : null),
    });
  }
  const press = (at: Element): void => {
    for (const type of ["pointerdown", "focusin"]) page.dispatchEvent(Object.assign(new Event(type), { composedPath: () => [at] }));
  };
  for (const ground of ["main", "body", "html"]) {
    press(made["xpui-button"]!);
    press(made[ground]!);
    assert.ok(!made["html"]!.hasAttribute(HAND_ATTRIBUTE) && !made["body"]!.hasAttribute(HAND_ATTRIBUTE), ground);
  }
});

test("a press on what has the focus already is by hand, though no new focus comes", () => {
  const made = nest("html", "body", "div", "xpui-button", "span");
  const page = Object.assign(new EventTarget(), { defaultView: new EventTarget(), activeElement: made["xpui-button"] });
  watchPage(page as unknown as Document);
  const tell = (type: string, at: Element, more: object = {}): void =>
    void page.dispatchEvent(Object.assign(new Event(type), { ctrlKey: false, metaKey: false, altKey: false, composedPath: () => [at, made["xpui-button"]] }, more));
  tell("focusin", made["xpui-button"]!); // came by key
  assert.ok(!made["div"]!.hasAttribute(HAND_ATTRIBUTE));
  tell("pointerdown", made["span"]!); // and is pressed: the browser sends nothing more
  assert.ok(made["div"]!.hasAttribute(HAND_ATTRIBUTE));
  tell("keydown", made["span"]!, { key: "Tab" });
  assert.ok(!made["div"]!.hasAttribute(HAND_ATTRIBUTE));
});

test("only what has the focus says so: the one before lets go", () => {
  const page = Object.assign(new EventTarget(), { defaultView: new EventTarget() });
  watchPage(page as unknown as Document);
  const one = nest("html", "div", "xpui-button");
  const two = nest("html", "div", "xpui-switch", "input");
  const press = (at: Element): void => {
    for (const type of ["pointerdown", "focusin"]) page.dispatchEvent(Object.assign(new Event(type), { composedPath: () => [at] }));
  };
  const told = (): boolean[] => [one["div"]!, two["div"]!, one["html"]!, two["html"]!].map((at) => at.hasAttribute(HAND_ATTRIBUTE));
  press(one["xpui-button"]!);
  assert.deepEqual(told(), [true, false, false, false]);
  press(two["input"]!);
  assert.deepEqual(told(), [false, true, false, false]);
  const ground = nest("html", "body", "main");
  press(ground["main"]!); // a press beside everything gives the focus to what holds the whole page
  assert.ok(!ground["body"]!.hasAttribute(HAND_ATTRIBUTE));
  assert.deepEqual(told(), [false, false, false, false]);
  press(one["xpui-button"]!);
  press(ground["body"]!); // and so does what is around that
  assert.ok(!ground["html"]!.hasAttribute(HAND_ATTRIBUTE));
  assert.deepEqual(told(), [false, false, false, false]);
  const list = nest("html", "body", "main", "ul", "li"); // the next row after a deleted one has tabindex -1, lies in no piece and has a ring of its own
  press(list["li"]!);
  assert.ok(list["ul"]!.hasAttribute(HAND_ATTRIBUTE));
  const shell = nest("html", "xpui-shell", "main"); // what is in a piece is never the ground
  press(shell["main"]!);
  assert.ok(shell["html"]!.hasAttribute(HAND_ATTRIBUTE));
  assert.ok(!list["ul"]!.hasAttribute(HAND_ATTRIBUTE));
});

test("a press on another part of the piece that has the focus is by hand too, as on a slider's bar around its field", () => {
  for (const [piece, field, isTyped] of [["xpui-slider", "input", false], ["slider", "input", false], ["xpui-slider", "textarea", true]] as const) {
    const made = nest("html", "body", "div", piece, "label", "bar", field); // also on a page that left out data-xpui
    const page = Object.assign(new EventTarget(), { defaultView: new EventTarget(), activeElement: made[field], body: made["body"] });
    const end = watchPage(page as unknown as Document);
    const path = (at: string): Element[] => { const out: Element[] = []; for (let one: Element | null = made[at]!; one; one = one.parentElement) out.push(one); return out; };
    const tell = (type: string, at: string, more: object = {}): void =>
      void page.dispatchEvent(Object.assign(new Event(type), { ctrlKey: false, metaKey: false, altKey: false, composedPath: () => path(at) }, more));
    tell("focusin", field); // came by key, Shift+Tab
    assert.ok(!made["div"]!.hasAttribute(HAND_ATTRIBUTE) && !made["slider"]?.hasAttribute(HAND_ATTRIBUTE));
    tell("pointerdown", "bar"); // the bar takes the press and keeps the focus in the field: the browser sends nothing more
    const home = made[piece === "slider" ? "slider" : "div"]!;
    assert.equal(home.hasAttribute(HAND_ATTRIBUTE), !isTyped, `${piece} ${field}`);
    end();
  }
  const away = nest("html", "body", "div", "xpui-card", "p");
  const other = nest("html", "body", "div", "xpui-button");
  const page = Object.assign(new EventTarget(), { defaultView: new EventTarget(), activeElement: other["xpui-button"], body: other["body"] });
  const end = watchPage(page as unknown as Document);
  page.dispatchEvent(Object.assign(new Event("focusin"), { composedPath: () => [other["xpui-button"]] }));
  page.dispatchEvent(Object.assign(new Event("pointerdown"), { composedPath: () => [away["p"], away["xpui-card"], away["div"]] }));
  assert.ok(!away["div"]!.hasAttribute(HAND_ATTRIBUTE) && !other["div"]!.hasAttribute(HAND_ATTRIBUTE), "a press in another piece waits for its own focus");
  end();
});
