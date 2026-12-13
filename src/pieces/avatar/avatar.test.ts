import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage, type FakeElement } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import type { Status } from "../status-light/status-light.ts";
import { mount, stateWords } from "./avatar.ts";
import { demo } from "./demo.ts";
import { avatarBlock, avatarWords, type Person } from "./markup.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const names = ["Ada Lunmoor", "Suna Kelbry", "Mira Tolvane"];

/** People with their lights: one with the name beside it, or several in a block. Someone without a state has no light. */
function avatar(given: readonly (Status | undefined)[], beside = false) {
  const page = openPage();
  const root = page.add();
  Object.assign(root.ownerDocument.defaultView!, {
    addEventListener: () => {},
    getComputedStyle: () => ({ color: "rgb(0, 0, 0)", getPropertyValue: () => "" }),
    IntersectionObserver: class {
      observe = (): void => {};
      disconnect = (): void => {};
    },
  });
  const add = (on: FakeElement, selector: string, text = "", attributes = {}): FakeElement & { textContent: string } => {
    const made = Object.assign(page.add(attributes, on), { textContent: text, style: { setProperty() {}, removeProperty() {} } });
    on.children[selector] = made;
    return made;
  };
  const people = given.map((state, i) => {
    const person = add(root, `person ${i}`, "", { "aria-label": state ? `${names[i]}, ${stateWords[state]}` : names[i]!, "data-xpui-name": names[i]! });
    if (state) add(person, ".xpui-avatar__state", stateWords[state]);
    return person;
  });
  const lights = given.flatMap((state, i) => {
    if (!state) return [];
    const light = add(root, ".xpui-status-light", "", state === "online" ? {} : { "data-xpui-state": state });
    for (const part of ["point", "picture", "bed", "front", "back"]) add(light, `.xpui-status-light__${part}`);
    for (const [name, word] of Object.entries(stateWords)) add(light, `.xpui-status-light__word--${name}`, word);
    if (beside) add(light, ".xpui-status-light__said", stateWords[state], { "data-xpui-of": names[i]! });
    return [Object.assign(light, { closest: () => (beside ? null : people[i]!) })];
  });
  if (beside) root.children[".xpui-avatar__status"] = lights[0]!;
  root.children[".xpui-status-light"] = lights[0]!;
  const all: Record<string, readonly FakeElement[]> = { ".xpui-avatar__person": people, ".xpui-status-light": lights };
  Object.assign(root, { querySelectorAll: (selector: string) => all[selector] ?? [] });
  const states = (): string[] => lights.map((light) => light.getAttribute("data-xpui-state") ?? "online");
  return { page, root, people, lights, states, copy: mount(asRoot(root)) };
}

test("its demo can be stopped anywhere, and leaves everybody as they were", async () => {
  for (const [given, beside] of [[["online"], true], [["busy", "away"], false]] as const) {
    await checkDemo(demo, () => {
      const { page, copy, states, people } = avatar(given, beside);
      return { page, copy, look: () => [states(), people.map((person) => person.getAttribute("aria-label"))] };
    });
  }
});

test("in a block the right one changes, also where someone before them has no state", () => {
  const { copy, states, people } = avatar(["online", undefined, "away"]);
  copy.set("busy", 2);
  assert.deepEqual(states(), ["online", "busy"]);
  assert.equal(people[2]!.getAttribute("aria-label"), "Mira Tolvane, Busy");
  assert.equal((people[2]!.children[".xpui-avatar__state"] as FakeElement & { textContent: string }).textContent, "Busy");
  copy.set("busy", 1); // nothing is known about her
  copy.set("busy", 9);
  assert.deepEqual(states(), ["online", "busy"]);
});

test("a page in another language gives its own word", () => {
  const { copy, people } = avatar(["online", "busy"]);
  copy.set("away", 1, "Abwesend");
  assert.equal(people[1]!.getAttribute("aria-label"), "Suna Kelbry, Abwesend");
});

test("beside a name the light says it, with the name", () => {
  const { copy, lights } = avatar(["online"], true);
  copy.set("away");
  assert.equal((lights[0]!.children[".xpui-status-light__said"] as FakeElement & { textContent: string }).textContent, "Ada Lunmoor: Away");
});

test("destroyed, nothing of it runs or answers", () => {
  const { page, copy, states } = avatar(["online", "busy"]);
  copy.set("away");
  page.frames(3);
  copy.destroy();
  page.frames(2);
  assert.equal(page.waiting(), 0);
  copy.set("offline");
  assert.deepEqual(states(), ["away", "busy"]);
});

test("the button says everybody with their state, the list is not read again, and nobody without a state gets a light", () => {
  const people: Person[] = [
    { name: "Ada Lunmoor", letters: "AL", state: "busy" },
    { name: "Suna Kelbry", letters: "SK" },
  ];
  const block = String(avatarBlock(people));
  assert.ok(block.includes('aria-label="Ada Lunmoor, Busy; Suna Kelbry"') && block.includes('aria-hidden="true"'));
  assert.equal(block.match(/xpui-avatar__light/g)!.length, 1);
  const alone = String(avatarBlock([people[0]!]));
  assert.ok(alone.includes('role="img" aria-label="Ada Lunmoor, Busy"') && !alone.includes("<button")); // one person has nothing to open
  assert.ok(!String(avatarBlock([people[0]!], true)).includes("xpui-avatar__light")); // it stands beside the name
  assert.ok(String(avatarWords("Ada Lunmoor", "busy")).includes('role="status" data-xpui-of="Ada Lunmoor">Ada Lunmoor: Busy<'));
  assert.ok(!String(avatarWords("Ada Lunmoor")).includes("xpui-status-light"));
});

/** A stack of so many, at 100 from the left, whose faces stand 80 apart once it is open. They have no light: that would need a canvas. */
function stack(count: number, page: Page = fakePage(), dir = "ltr") {
  const people = Array.from({ length: count }, (_, i) => ({ name: `Person ${i}`, letters: "AB" }));
  const [root, other] = page.read(`<span class="xpui-avatar" dir="${dir}">${avatarBlock(people)}</span><button>Other</button>`) as [Item, Item];
  page.body.append(root, other);
  const find = (name: string): Item => root.querySelector(`.xpui-avatar__${name}`)!;
  const [opener, panel] = [find("opener"), find("people")];
  const persons = root.querySelectorAll(".xpui-avatar__person");
  const faces = root.querySelectorAll(".xpui-avatar__square");
  const number = (of: Item, name: string): number => parseFloat((of.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-avatar-${name}`)) || 0;
  find("stack").box = { left: 100, top: 100, width: 44 + (Math.min(4, count) - 1) * 32, height: 44 };
  for (const [i, face] of faces.entries()) {
    const at = dir === "rtl" ? 400 - i * 80 : 100 + (i % 4) * 80;
    face.box = { left: at, top: 100 + Math.floor(i / 4) * 100, width: 44, height: 44 };
    const own = face.getBoundingClientRect.bind(face) as () => { left: number; top: number; right: number };
    const off = (name: string): number => number(persons[i]!, name) * (1 - number(panel, "open"));
    // a browser counts a way that is drawn
    Object.assign(face, { getBoundingClientRect: () => ({ ...own(), left: own().left + off("x"), top: own().top + off("y") }) });
  }
  const lefts = (): number[] => faces.map((face) => (face.getBoundingClientRect() as { left: number }).left);
  return { page, root, other, opener, panel, persons, faces, number, lefts, copy: mount(asRoot(root)), isShown: () => panel.matches(":popover-open") };
}

test("every face comes from where it lay in the stack, and the ones that were hidden from behind the last", () => {
  const { page, opener, panel, lefts, faces, isShown, number } = stack(6);
  page.click(opener);
  assert.equal(isShown(), true);
  assert.equal(opener.getAttribute("aria-expanded"), "true");
  assert.deepEqual(lefts().map(Math.round), [100, 132, 164, 196, 196, 196]);
  page.frames(120);
  assert.equal(number(panel, "open"), 1);
  assert.deepEqual(lefts(), faces.map(({ box }) => box.left));
});

test("from the right to the left it is the mirrored way", () => {
  const { page, opener, lefts } = stack(3, fakePage(), "rtl");
  page.click(opener);
  assert.deepEqual(lefts().map(Math.round), [164, 132, 100]);
});

test("turned back halfway no face jumps, and at the end it is a stack again with nothing of ours left on it", () => {
  const { page, opener, panel, persons, lefts, isShown } = stack(4);
  page.click(opener);
  page.frames(8);
  const before = lefts();
  assert.ok(before[3]! > 200 && before[3]! < 339);
  page.click(panel);
  assert.deepEqual(lefts().map((left) => left.toFixed(3)), before.map((left) => left.toFixed(3)));
  page.frames(120);
  assert.equal(isShown(), false);
  assert.equal(opener.getAttribute("aria-expanded"), "false");
  for (const { style } of [panel, ...persons]) assert.deepEqual([...(style as unknown as { properties: Map<string, string> }).properties.keys()].filter((name) => name.startsWith("--xpui-avatar") && name !== "--xpui-avatar-i"), []);
  assert.equal(page.waiting(), 0);
});

test("the last step of a way is less than half a pixel", () => {
  const { page, opener, lefts } = stack(4);
  page.click(opener);
  let [last, step] = [lefts()[3]!, 0];
  while (page.waiting() > 0) {
    page.frames(1);
    if (lefts()[3] !== last) step = Math.abs(lefts()[3]! - last);
    last = lefts()[3]!;
  }
  assert.equal(last, 340);
  assert.ok(step < 0.5, `${step}`);
});

test("Escape, a press beside it and a second press close it, and the keyboard stays at its button", () => {
  const { page, opener, panel, other, isShown, copy } = stack(4);
  const settled = (): boolean => (page.frames(120), isShown());
  opener.focus();
  page.press("Enter");
  assert.equal(settled(), true);
  page.press("Escape");
  assert.equal(settled(), false);
  assert.ok(page.active === opener);
  copy.open();
  page.click(other);
  assert.equal(settled(), false);
  page.click(opener);
  page.click(panel);
  assert.equal(settled(), false);
});

test("asked for less movement it is open and closed at once, and destroyed it is as it was sent", () => {
  const { page, opener, panel, isShown, copy, number } = stack(4);
  page.prefersReduced(true);
  copy.open();
  assert.deepEqual([isShown(), number(panel, "open"), page.waiting()], [true, 1, 0]);
  copy.close();
  assert.equal(isShown(), false);
  copy.open();
  copy.destroy();
  assert.equal(isShown(), false);
  assert.deepEqual([opener.getAttribute("aria-expanded"), opener.getAttribute("popovertarget")], ["false", "xpui-avatar-people"]);
  copy.open();
  assert.equal(isShown(), false);
});

test("a list that is longer than its room scrolls by the keys of its button, and Tab never stops in it", () => {
  const { page, root, opener, copy } = stack(30);
  const list = root.querySelector(".xpui-avatar__list")!;
  const went: object[] = [];
  let long = 756;
  Object.defineProperties(list, { scrollHeight: { get: () => long }, clientHeight: { get: () => 420 } });
  Object.assign(list, { scrollTo: (to: { top: number }) => (went.push(to), (list.scrollTop = to.top)) });
  opener.focus();
  const tops = (...keys: [string, object?][]): number[] => {
    went.length = 0;
    for (const [key, more] of keys) page.press(key, more);
    return went.map((to) => (to as { top: number }).top);
  };
  assert.equal(list.getAttribute("tabindex"), "-1");
  assert.equal(page.press("ArrowDown").defaultPrevented, false); // closed, the key is the page's
  page.press("Enter");
  page.frames(120);
  assert.deepEqual(tops(["ArrowDown"], ["ArrowDown"], ["ArrowUp"], ["PageDown"], ["End"], ["PageUp"], ["Home"]), [40, 80, 40, 336, 336, 0, 0]);
  assert.equal(page.press("End").defaultPrevented, true);
  assert.equal(page.press("ArrowDown").defaultPrevented, true); // at its end it stays, or the page would scroll and close it
  assert.equal(page.press("ArrowDown", { ctrlKey: true }).defaultPrevented, false);
  // held down it goes on from where it is called to, not from where the movement has come
  page.press("Home");
  Object.assign(list, { scrollTo: (to: object) => void went.push(to) });
  list.scrollTop = 0;
  assert.deepEqual(tops(["ArrowDown"], ["ArrowDown", { repeat: true }], ["ArrowDown", { repeat: true }]), [40, 80, 120]);
  long = 420;
  assert.equal(page.press("ArrowDown").defaultPrevented, false); // nothing to scroll
  copy.destroy();
  assert.equal(list.getAttribute("tabindex"), null);
});

test("asked for less movement the list is there at once", () => {
  const { page, root, opener } = stack(30);
  const list = root.querySelector(".xpui-avatar__list")!;
  const how: unknown[] = [];
  Object.defineProperties(list, { scrollHeight: { get: () => 756 }, clientHeight: { get: () => 420 } });
  Object.assign(list, { scrollTo: ({ behavior }: { behavior: string }) => how.push(behavior) });
  opener.focus();
  page.press("Enter");
  page.press("End");
  page.prefersReduced(true);
  page.press("End");
  assert.deepEqual(how, ["smooth", "instant"]);
});
