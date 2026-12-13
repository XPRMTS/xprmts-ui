import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { switchMarkup } from "./markup.ts";
import { mount } from "./switch.ts";

class Part extends FakeElement {
  text = "";
  offsetWidth = 56;
  offsetHeight = 32;
  off = false;
  matches(selector: string): boolean {
    return selector === ":disabled" && this.off;
  }
  getBoundingClientRect(): object {
    return { left: 100, top: 50, width: 56, height: 32 };
  }
  setPointerCapture(): void {}
  override closest(selector: string): FakeElement | null {
    return selector === "a, button" ? null : super.closest(selector);
  }
  get textContent(): string {
    return this.text;
  }
  set textContent(text: string) {
    this.text = text;
  }
}

class Input extends Part {
  checked = false;
  form: EventTarget | null = null;
  bubble: (event: Event) => void = () => {};
  /** A press as the browser makes it: from a script, the keyboard, or at the end of a label's click. */
  click(): void {
    if (this.off) return;
    this.checked = !this.checked;
    for (const type of ["input", "change"]) {
      this.dispatchEvent(new Event(type));
      this.bubble(new Event(type));
    }
  }
}

const LINES = { "is-off": "Off", "is-on": "On", "turning-on": "Setting it up", "turning-off": "Turning it off", failed: "No answer" };

let page: FakePage;
let own: FakeDocument & EventTarget;
let direction = "ltr";
function freshPage(): void {
  page = openPage();
  const { defaultView } = page.html.ownerDocument;
  own = Object.assign(new EventTarget(), page.html.ownerDocument, {
    defaultView: Object.assign(new EventTarget(), defaultView, { getComputedStyle: () => ({ direction, getPropertyValue: (name: string) => (name === "--xpui-time-light" ? "420ms" : "200ms") }) }),
  });
}
beforeEach(() => {
  freshPage();
  direction = "ltr";
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

function open({ on = false, options = {}, given = {} }: { on?: boolean; options?: object; given?: Readonly<Record<string, string>> } = {}) {
  const root = new Part(own, given, page.html);
  const input = new Input(own);
  const [row, box, track, said] = [new Part(own), new Part(own), new Part(own), new Part(own)];
  input.checked = on;
  input.bubble = (event) => root.dispatchEvent(Object.defineProperty(event, "target", { value: input }));
  Object.assign(root.children, { ".xpui-switch__input": input, input, ".xpui-switch__row": row, ".xpui-switch__box": box, ".xpui-switch__track": track, ".xpui-switch__said": said });
  for (const [name, text] of Object.entries(LINES)) root.children[`.xpui-switch__${name}`] = Object.assign(new Part(own), { text });
  const copy = mount(asRoot(root), options);

  const number = (name: string, rest: number): number => Number(track.style.properties.get(`--xpui-switch-${name}`) ?? rest);
  const state = (): string | null => root.getAttribute("data-xpui-state");
  const send = (to: EventTarget, type: string, more: object): Event => {
    const event = Object.assign(new Event(type, { cancelable: true }), more);
    to.dispatchEvent(event);
    return event;
  };
  return {
    root, input, copy, said, state,
    /** What a visitor sees: which end, and the words. */
    look: () => {
      const line = root.getAttribute("data-xpui-says") ?? (state() === "failed" ? "failed" : `${state() === "working" ? "turning" : "is"}-${input.checked ? "on" : "off"}`);
      return { on: input.checked, at: number("at", Number(input.checked)), line };
    },
    grown: (): number => number("grown", 0),
    inline: (): number => track.style.properties.size,
    /** Lets `ms` pass, what was promised come, and what moves arrive. */
    async wait(ms: number): Promise<void> {
      mock.timers.tick(ms);
      for (let i = 0; i < 5; i++) await Promise.resolve();
      page.frames(200);
    },
    pointer(type: string, clientX: number): void {
      const event = { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, clientX, clientY: 60 };
      if (type === "pointerup" || type === "pointercancel") send(own, type, event);
      else for (const to of [row, box]) send(to, type, event);
    },
    /** The click that a browser sends after a press on the label. */
    click: (detail = 1): boolean => !send(row, "click", { detail }).defaultPrevented,
  };
}

/** A page's work, answered by hand. */
function job() {
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  return { promise, done: () => resolve(), fail: () => reject(new Error("no")) };
}

const off = { on: false, at: 0, line: "is-off" };
const on = { on: true, at: 1, line: "is-on" };
const turningOn = { on: true, at: 1, line: "turning-on" };
const failed = { on: false, at: 0, line: "failed" };

test("a change nobody said more about is done at once, and comes to rest by itself", async () => {
  const { input, look, inline, wait } = open();
  input.click();
  assert.deepEqual(look(), { on: true, at: 0, line: "is-off" });
  page.frames(5);
  const { at } = look();
  assert.ok(at > 0 && at < 1);
  await wait(1);
  assert.equal(look().line, "is-on", "the words change with it");
  await wait(150);
  assert.deepEqual([look(), inline(), page.waiting()], [on, 0, 0]);
});

test("it says nothing new for 150ms, then breathes for as long as the work takes, and rests when it is done", async () => {
  const { copy, input, look, grown, said, inline, wait } = open();
  const work = job();
  input.click();
  copy.until(work.promise);
  await wait(149);
  assert.deepEqual(look(), { ...on, line: "is-off" });
  await wait(1);
  assert.deepEqual([look(), input.getAttribute("aria-busy"), said.text], [turningOn, "true", "Setting it up"]);
  const breaths: number[] = [];
  for (let i = 0; i < 4; i++) {
    breaths.push(grown());
    await wait(420);
  }
  assert.deepEqual(breaths, [9, -5, 9, -5]);
  work.done();
  await wait(0);
  assert.deepEqual([look(), input.getAttribute("aria-busy"), said.text, grown()], [on, null, "On", 0]);
  await wait(5000);
  assert.deepEqual([inline(), page.waiting()], [0, 0]);
});

test("work that is over at once never says that it was under way", async () => {
  const { copy, root, input, look, said, wait } = open();
  const states: (string | null)[] = [];
  root.observers.add((name) => name === "data-xpui-state" && states.push(root.getAttribute(name)));
  input.click();
  copy.until(Promise.resolve());
  await wait(0);
  assert.equal(look().line, "is-on");
  await wait(1000);
  assert.deepEqual([look(), said.text, states.filter(Boolean)], [on, "", []]);
});

test("what failed goes back by itself, says so, and stays so until the next press", async () => {
  const { copy, input, look, said, inline, wait } = open();
  for (const after of [0, 900]) {
    const work = job();
    input.click();
    copy.until(work.promise);
    await wait(after);
    work.fail();
    await wait(0);
    assert.deepEqual([look(), said.text], [failed, "No answer"], `after ${after}ms`);
    await wait(20_000);
    assert.deepEqual([look(), inline()], [failed, 0]);
  }
  input.click();
  await wait(0);
  await wait(150);
  assert.deepEqual(look(), on);
});

test("what nobody answers counts as failed in the end, and an answer that still comes counts", async () => {
  const { copy, input, look, wait } = open({ options: { giveUpMs: 5000 } });
  const work = job();
  input.click();
  copy.until(work.promise);
  await wait(150);
  await wait(4849);
  assert.deepEqual([look().on, look().line], [true, "turning-on"]);
  await wait(1);
  assert.deepEqual(look(), failed);
  work.done();
  await wait(0);
  assert.deepEqual(look(), on);
});

test("with giveUpMs at 0 it waits for as long as it takes", async () => {
  const { copy, input, look, wait } = open({ options: { giveUpMs: 0 } });
  input.click();
  copy.until(new Promise(() => {}));
  await wait(10);
  await wait(3_600_000);
  assert.equal(look().line, "turning-on");
});

test("pressed again while it waits, it turns back, and only the newer answer counts", async () => {
  const { copy, input, look, wait } = open();
  const [first, second] = [job(), job()];
  input.click();
  copy.until(first.promise);
  await wait(600);
  input.click();
  copy.until(second.promise);
  await wait(0);
  assert.deepEqual([look().on, look().line], [false, "turning-on"], "the old words for a moment");
  await wait(150);
  assert.equal(look().line, "turning-off");
  second.done();
  await wait(0);
  assert.deepEqual(look(), off);
  first.done();
  await wait(0);
  assert.deepEqual(look(), off);
});

test("on and off again, and turning it off fails: it stands where the first change has left it", async () => {
  for (const [works, stands] of [[true, { ...failed, on: true, at: 1 }], [false, off]] as const) {
    for (const firstAnswers of [true, false]) {
      freshPage();
      const { copy, input, look, wait } = open();
      const [first, second] = [job(), job()];
      input.click();
      copy.until(first.promise);
      await wait(600);
      input.click();
      copy.until(second.promise);
      await wait(600);
      const answer = [(): void => (works ? first.done() : first.fail()), second.fail];
      if (!firstAnswers) answer.reverse();
      answer[0]!();
      await wait(0);
      assert.equal(look().line, "turning-off", "one answer is missing");
      answer[1]!();
      await wait(0);
      assert.deepEqual(look(), stands, `the first ${works ? "worked" : "failed"}, and came ${firstAnswers ? "first" : "last"}`);
    }
  }
});

test("a page that says it late is heard as well, and a script that turned it itself", async () => {
  const { copy, input, look, wait } = open();
  input.click();
  await wait(0);
  await wait(400);
  const late = job();
  copy.until(late.promise);
  await wait(0);
  await wait(150);
  assert.deepEqual(look(), turningOn);
  late.fail();
  await wait(0);
  assert.deepEqual(look(), failed);

  const other = open();
  const work = job();
  other.input.checked = true;
  other.copy.until(work.promise);
  page.frames(2);
  assert.ok(other.look().at < 1, "it goes there");
  await other.wait(150);
  assert.deepEqual(other.look(), turningOn);
  work.done();
  await other.wait(0);
  assert.deepEqual(other.look(), on);
});

test("turned by a script at rest, the next press starts from where it stands", async () => {
  const { input, look } = open();
  input.checked = true;
  assert.deepEqual(look(), on);
  input.click();
  page.frames(1);
  assert.ok(look().at > 0.5);
});

test("turned by a script or the back button, it is held and dragged from where it stands", async () => {
  for (const [stood, from, way] of [[false, 145, 7], [true, 108, -7]] as const) {
    freshPage();
    const { root, input, look, pointer, click, wait } = open({ on: stood });
    const heard: string[] = [];
    root.addEventListener("change", () => heard.push("change"));
    input.checked = !stood; // nobody tells
    pointer("pointerdown", from);
    assert.equal(look().at, Number(!stood), "it doesn't jump in the hand");
    pointer("pointermove", from + way);
    assert.equal(look().at, Number(!stood), "a little further the same way");
    pointer("pointerup", from + way);
    click();
    await wait(200);
    assert.deepEqual([look().on, look().at, heard], [!stood, Number(!stood), []]);
  }
});

test("the slice follows the hand, past the middle counts, and the click after it is no second press", async () => {
  for (const [mirrored, to, turned] of [["ltr", 130, true], ["ltr", 112, false], ["rtl", 82, true]] as const) {
    direction = mirrored;
    freshPage();
    const { root, input, look, pointer, click, wait } = open();
    const heard: string[] = [];
    for (const type of ["input", "change"]) root.addEventListener(type, () => heard.push(type));
    pointer("pointerdown", 108);
    pointer("pointermove", 110);
    assert.equal(look().at, 0, "that is still a press");
    pointer("pointermove", to);
    page.frames(60);
    assert.ok(look().at > 0);
    assert.equal(look().at, Math.abs(to - 108) / 35);
    pointer("pointerup", to);
    assert.equal(click(), false);
    assert.ok(click(0), "the keyboard's counts");
    await wait(0);
    await wait(200);
    assert.deepEqual([look(), heard], turned ? [on, ["input", "change"]] : [off, []]);
    assert.equal(input.checked, turned);
  }
});

test("a scroll takes the hand back", async () => {
  const { look, pointer, wait } = open();
  pointer("pointerdown", 108);
  pointer("pointermove", 135);
  pointer("pointercancel", 135);
  await wait(200);
  assert.deepEqual(look(), off);
});

test("held, the slice is wider, and a switch that is off limits answers nothing", async () => {
  const { root, input, grown, pointer, wait } = open();
  pointer("pointerdown", 108);
  await wait(0);
  assert.deepEqual([grown(), root.getAttribute("data-xpui-held")], [5, "true"]);
  pointer("pointerup", 108);
  await wait(200);
  assert.equal(grown(), 0);
  input.off = true;
  pointer("pointerdown", 108);
  pointer("pointermove", 140);
  await wait(0);
  assert.equal(grown(), 0);
});

test("a link in the words is pressed by itself: the switch doesn't answer, and does again at the next press", () => {
  const { root, grown, pointer } = open();
  const row = root.children[".xpui-switch__row"]!;
  const link = { closest: () => link };
  row.dispatchEvent(Object.defineProperty(Object.assign(new Event("pointerdown"), { pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: 1, clientX: 10, clientY: 60 }), "target", { value: link }));
  page.frames(200);
  assert.deepEqual([root.getAttribute("data-xpui-held"), grown()], [null, 0]);
  pointer("pointerup", 10);
  pointer("pointerdown", 10);
  page.frames(200);
  assert.equal(root.getAttribute("data-xpui-held"), "true");
});

test("no wording may be squeezed: a hidden one that is broken to letters makes the row as high as a page", () => {
  const lines = readCss(readFileSync(new URL("./switch.css", import.meta.url), "utf8")).declarations.filter(({ rule }) => rule.prelude === ".xpui-switch__line > *");
  assert.ok(lines.length > 0);
  assert.ok(lines.every(({ property }) => property !== "min-width"));
});

test("only words with one of 14 letters or more may be broken, in the name or in any of its lines", () => {
  const isLong = (name: string, on: string): boolean => String(switchMarkup({ name, words: { off: "Off", on } })).includes("data-xpui-long");
  assert.deepEqual([isLong("Nightly backup", "On, every night at 2:00"), isLong("Donaudampfschiff", "On"), isLong("Sound", "Datenschutzeinstellungen")], [false, true, true]);
});

test("nothing reaches past the end of its row, where it would let a page scroll sideways", () => {
  const css = readFileSync(new URL("./switch.css", import.meta.url), "utf8");
  const reach = /\.xpui-switch__box::after \{([^}]*)\}/.exec(css)?.[1] ?? "";
  assert.match(reach, /inset-inline: -8px 0;/);
  assert.doesNotMatch(reach, /inset:/);
});

test("a Space held down since before the focus came presses nothing, and one that went down here does", () => {
  const { input } = open();
  const space = (repeat: boolean): boolean => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key: " ", repeat });
    input.dispatchEvent(event);
    return !event.defaultPrevented;
  };
  assert.equal(space(true), false);
  assert.deepEqual([space(false), space(true)], [true, true], "the browser's own press");
  input.dispatchEvent(new Event("blur"));
  assert.equal(space(true), false, "the focus was away while it was held");
});

test("asked for less movement it lands at once, and stands still while it waits", async () => {
  const { copy, input, look, grown, wait } = open();
  page.prefersReduced(true);
  const work = job();
  input.click();
  copy.until(work.promise);
  assert.equal(look().at, 1);
  await wait(150);
  await wait(3000);
  assert.deepEqual([look(), grown(), page.waiting()], [turningOn, 0, 0]);
  work.done();
  await wait(0);
  assert.deepEqual(look(), on);
});

test("less movement asked for while it works: it stands still at once, and breathes again when that is taken back", async () => {
  const { copy, input, look, grown, wait } = open();
  input.click();
  copy.until(new Promise(() => {}));
  await wait(150);
  assert.equal(grown(), 9);
  page.prefersReduced(true);
  await wait(2000);
  assert.deepEqual([look(), grown(), page.waiting()], [turningOn, 0, 0]);
  page.prefersReduced(false);
  await wait(0);
  assert.equal(grown(), 9);
});

test("a form that is reset forgets what was under way", async () => {
  const { copy, input, look, wait } = open();
  const form = new EventTarget();
  input.form = form;
  const work = job();
  input.click();
  copy.until(work.promise);
  await wait(400);
  own.dispatchEvent(Object.defineProperty(new Event("reset"), "target", { value: form }));
  input.checked = false; // what the browser does next
  await wait(1);
  assert.deepEqual(look(), off);
  work.done();
  await wait(1000);
  assert.deepEqual(look(), off);
});

test("a page can open with it at work, or failed", async () => {
  const working = open({ on: true, given: { "data-xpui-state": "working" } });
  assert.deepEqual(working.look(), turningOn);
  const work = job();
  working.copy.until(work.promise);
  await working.wait(150);
  work.fail();
  await working.wait(0);
  assert.deepEqual(working.look(), failed);

  const bad = open({ given: { "data-xpui-state": "failed" } });
  assert.deepEqual([bad.look(), bad.inline()], [failed, 0]);
  bad.input.click();
  await bad.wait(0);
  await bad.wait(150);
  assert.deepEqual(bad.look(), on);
});

test("destroy leaves nothing running, and an answer that comes later reaches nobody", async () => {
  const { root, copy, input, said, look, inline, wait } = open();
  const work = job();
  input.click();
  copy.until(work.promise);
  await wait(400);
  copy.destroy();
  assert.deepEqual([look(), inline(), said.text, input.getAttribute("aria-busy")], [on, 0, "", null]);
  const again = mount(asRoot(root));
  work.fail();
  copy.until(Promise.reject(new Error("late")).catch(() => {}));
  copy.reset();
  await wait(5000);
  assert.deepEqual([look(), page.waiting()], [on, 0]);
  input.click();
  await wait(0);
  await wait(150);
  assert.deepEqual(look(), off);
  again.destroy();
});

test("two on one page keep to themselves", async () => {
  const [one, two] = [open(), open()];
  one.input.click();
  one.copy.until(new Promise(() => {}));
  await one.wait(150);
  assert.deepEqual([one.look(), two.look()], [turningOn, off]);
});

test("the markup is a native switch with every line in its place", () => {
  const all = switchMarkup({ name: "Sync <all>", field: "sync", value: "yes", on: true, words: { on: "On", off: "Off", failed: "No answer" } }).toString();
  assert.ok(!/data-xpui="/.test(all));
  assert.match(all, /type="checkbox" role="switch" name="sync" value="yes" checked=""/);
  assert.match(all, /Sync &lt;all&gt;.*is-off">Off<.*is-on">On<.*turning-on">Turning on<.*turning-off">Turning off<.*__failed"><svg class="xpui-sign".*No answer/);
  assert.match(switchMarkup({ name: "A", words: "Asks for a code" }).toString(), /class="xpui-switch__is-off xpui-switch__is-on">Asks for a code</);
  assert.ok(!/__line/.test(switchMarkup({ name: "A" }).toString()));
  assert.match(switchMarkup({ name: "A", state: "working", on: true }).toString(), /data-xpui-state="working".*aria-busy="true"/s);
});

const sheet = readCss(readFileSync(new URL("switch.css", import.meta.url), "utf8"));

test("every part the stylesheet names is in the markup, and the other way round", () => {
  const partsIn = (text: string): string[] => [...new Set(text.match(/xpui-switch__[a-z-]+/g))].sort();
  const markup = switchMarkup({ name: "A", words: { on: "On", off: "Off" } }).toString();
  assert.deepEqual(partsIn(sheet.rules.map(({ prelude }) => prelude).join()), partsIn(markup));
});

test("at any moment exactly one line shows, and it is the one for that moment", () => {
  const shown = sheet.declarations.filter(({ rule, property, value }) => rule.prelude.includes("data-xpui-says") && property === "visibility" && value === "visible");
  assert.equal(shown.length, 1);
  const selectors = shown[0]!.rule.prelude.split(/,\s*(?=\.xpui-switch[[:])/);
  for (const says of [undefined, ...Object.keys(LINES)]) {
    for (const state of says ? [undefined] : [undefined, "working", "failed"]) { // the script takes the one off before it writes the other
      for (const isOn of [true, false]) {
        const bit = (is: boolean): string => (is ? "1" : "0");
        const holds = (selector: string): boolean =>
          /^1+$/.test(selector.replace(".xpui-switch", "").replace(/ \S+$/, "")
            .replace(/\[data-xpui-(says|state)(?:="([\w-]+)")?\]/g, (_, name: string, asked?: string) => {
              const given = name === "says" ? says : state;
              return bit(given !== undefined && (asked === undefined || given === asked));
            })
            .replaceAll(":has(:checked)", bit(isOn))
            .replace(/:not\(([01, ]+)\)/g, (_, any: string) => bit(!any.includes("1"))));
        const line = says ?? (state === "failed" ? "failed" : `${state ? "turning" : "is"}-${isOn ? "on" : "off"}`);
        assert.deepEqual(selectors.filter(holds).map((selector) => selector.split("__").at(-1)), [line], `${says} ${state} ${isOn}`);
      }
    }
  }
});

test("without a script the slice gets as wide in the hand as with one", () => {
  const wide = sheet.declarations.filter(({ property }) => property === "--xpui-switch-wide").map(({ value }) => value);
  assert.deepEqual(wide, ["calc(16px + var(--xpui-switch-grown, 0) * 1px)", "calc(16px + var(--xpui-switch-grown, 5) * 1px)"]);
});

test("its demo can be stopped anywhere, and leaves the switch as it was", async () => {
  await checkDemo(demo, () => {
    freshPage();
    const { copy, input, look, grown, said } = open();
    return { page, copy, use: () => input.click(), speaks: () => said.text, look: () => [look(), grown(), said.text] };
  });
});
