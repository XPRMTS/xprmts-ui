import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, mock, test } from "node:test";
import { attributes } from "../../core/index.ts";
import { FINGER_MS } from "../../behaviours/touch.ts";
import { asRoot, FakeElement, openPage, templateDocument, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { mount } from "./button.ts";
import { demo } from "./demo.ts";
import { buttonMarkup, buttonTag } from "./markup.ts";

/** As much of an element as a layer and a light need. */
class Part extends FakeElement {
  readonly inside: Part[] = [];
  className = "";
  offsetWidth = 0;
  text = "Save";
  gone = Promise.withResolvers<void>();
  remove = (): void => {};
  getAnimations(): object[] {
    return [{ finished: this.gone.promise }];
  }
  getBoundingClientRect(): object {
    return { left: 100, top: 50, right: 300, width: 200, height: 40 };
  }
  #add(part: Part): void {
    part.remove = () => void this.inside.splice(this.inside.indexOf(part), 1);
    this.inside.push(part);
  }
  append = (part: Part): void => this.#add(part);
  prepend = (part: Part): void => this.#add(part);
  replaceChildren(): void {
    this.inside.length = 0;
  }
  cloneNode(): Part {
    return Object.assign(new Part(this.ownerDocument), { className: "words", text: this.text });
  }
  isEqualNode(other: Part): boolean {
    return other.text === this.text;
  }
  override querySelector(selector: string): Part | null {
    return (selector in this.children ? (this.children[selector] as Part) : this.inside.find(({ className }) => className === "words")) ?? null;
  }
  querySelectorAll(): Part[] {
    return this.lights;
  }
  get lights(): Part[] {
    return this.inside.filter(({ className }) => className === "xpui-light");
  }
}

class Button extends Part {
  disabled = false;
  ring = false;
  matches(selector: string): boolean {
    return selector === ":disabled" ? this.disabled : this.ring;
  }
}

let page: FakePage;
let own: FakeDocument & EventTarget;
function freshPage(): void {
  page = openPage();
  const { defaultView } = page.html.ownerDocument;
  own = Object.assign(new EventTarget(), page.html.ownerDocument, {
    createElement: () => new Part(own),
    defaultView: Object.assign(new EventTarget(), defaultView, { getComputedStyle: () => ({ direction: "ltr", getPropertyValue: () => "200ms" }) }),
  });
}
beforeEach(() => {
  freshPage();
  mock.timers.enable({ apis: ["setTimeout"] });
});
afterEach(() => mock.timers.reset());

/** A short tap is seen first: the release is told after that moment, and the light has one of its own. */
function landed(): void {
  mock.timers.tick(150);
  mock.timers.tick(150);
}

function open(given: Readonly<Record<string, string>> = {}, options = {}) {
  const root = new Button(own, given, page.html);
  const [block, slice, words] = [new Part(own), new Part(own), new Part(own)];
  Object.assign(root.children, { ".xpui-button__block": block, ".xpui-button__slice": slice, ".xpui-button__words": words });
  const copy = mount(asRoot(root), options);

  const send = (on: EventTarget, type: string, more: object): Event => {
    const event = Object.assign(new Event(type, { cancelable: true }), more);
    on.dispatchEvent(event);
    return event;
  };
  const pointer = (type: string, pointerType = "mouse"): Event => send(type === "pointerup" || type === "pointercancel" ? own : root, type, { pointerId: 1, pointerType, isPrimary: true, button: 0, clientX: 120, clientY: 60 });
  const number = (name: string): number => Number(root.style.properties.get(`--xpui-button-${name}`) ?? 0);
  return {
    root, block, slice, words, copy, pointer,
    key: (type: "keydown" | "keyup", key: string): Event => send(type === "keyup" ? own : root, type, { key, repeat: false }),
    click: (): boolean => !send(root, "click", {}).defaultPrevented,
    /** Lets `ms` pass, and what moves arrive. */
    wait(ms: number): void {
      mock.timers.tick(ms);
      page.frames(240);
    },
    state: (): string | null => root.getAttribute("data-xpui-state"),
    busy: (): (string | null)[] => ["aria-busy", "aria-disabled"].map((name) => root.getAttribute(name)),
    breath: (): object => ({ breath: number("breath"), aside: number("aside") }),
    cut: (): object => ({ grown: number("grown"), share: number("share"), open: number("open") }),
  };
}

test("it is whole at rest, parts under a pointer, and closes again", () => {
  const { pointer, cut, wait } = open();
  pointer("pointerenter");
  wait(0);
  assert.deepEqual(cut(), { grown: 4, share: 0, open: 1 });
  pointer("pointerleave");
  wait(0);
  assert.deepEqual(cut(), { grown: 0, share: 0, open: 0 });
  assert.equal(page.waiting(), 0);
});

test("a press opens it further and lights both layers; letting go runs the light to the end; the click is free", () => {
  const { root, block, slice, pointer, cut, wait, click } = open();
  pointer("pointerdown", "touch");
  wait(FINGER_MS);
  assert.deepEqual(cut(), { grown: 7, share: 0, open: 1 });
  assert.equal(root.getAttribute("data-xpui-held"), "true");
  assert.deepEqual([block, slice].map(({ lights }) => lights[0]!.style.properties.get("--xpui-light-x")), ["20px", "20px"]);
  pointer("pointerup", "touch");
  assert.ok(click());
  landed();
  assert.equal(root.getAttribute("data-xpui-held"), "false");
  assert.ok(block.lights[0]!.style.properties.has("--xpui-light-run"));
  wait(0);
  assert.deepEqual(cut(), { grown: 0, share: 0, open: 0 });
});

test("a scroll takes the press back, and its light goes out where it is", () => {
  const { block, pointer, wait } = open();
  pointer("pointerdown", "touch");
  wait(FINGER_MS);
  pointer("pointercancel", "touch");
  landed();
  assert.equal(block.lights[0]!.getAttribute("data-xpui-lit"), "gone");
  assert.ok(!block.lights[0]!.style.properties.has("--xpui-light-run"));
});

test("the keyboard lights it from the middle, and its focus parts it", () => {
  const { root, block, key, cut, wait } = open();
  root.ring = true;
  root.dispatchEvent(new Event("focusin"));
  wait(0);
  assert.deepEqual(cut(), { grown: 4, share: 0, open: 1 });
  key("keydown", " ");
  assert.equal(block.lights[0]!.style.properties.get("--xpui-light-x"), "50%");
  key("keyup", " ");
});

test("work shows nothing new for 150ms, but takes no second press from the start", () => {
  const { copy, state, busy, click, wait } = open();
  copy.setWorking(true);
  assert.deepEqual([state(), busy(), click()], [null, ["true", "true"], false]);
  wait(149);
  assert.equal(state(), null);
  wait(1);
  assert.equal(state(), "working");
});

test("with no known length it breathes between two widths, its words step aside, and it never claims a share", () => {
  const { copy, cut, breath, wait } = open();
  copy.setWorking(true);
  wait(150);
  const seen: object[] = [];
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(cut(), { grown: 0, share: 0, open: 0 });
    seen.push(breath());
    wait(620);
  }
  assert.deepEqual(seen, [1, 0.2, 1, 0.2].map((breath) => ({ breath, aside: 1 })));
  copy.setWorking(true, 0.5); // now it is known: the words go back to their place, and stand still
  wait(0);
  assert.deepEqual([cut(), breath()], [{ grown: 0, share: 0.5, open: 0 }, { breath: 0, aside: 0 }]);
});

test("a kind without a slice waits without a movement nobody sees", () => {
  const { copy, wait } = open({ "data-xpui-kind": "quiet" });
  copy.setWorking(true);
  wait(150);
  mock.timers.tick(5000);
  assert.equal(page.waiting(), 0);
});

test("with a known length the slice is exactly that share, and nonsense is not a share", () => {
  const { copy, cut, wait } = open();
  copy.setWorking(true, 0.2);
  wait(150);
  assert.deepEqual(cut(), { grown: 0, share: 0.2, open: 0 });
  copy.setWorking(true, 0.65);
  wait(5000);
  assert.deepEqual(cut(), { grown: 0, share: 0.65, open: 0 });
  copy.setWorking(true, 7);
  wait(0);
  assert.equal((cut() as { share: number }).share, 1);
  copy.setWorking(true, NaN);
  wait(0);
  assert.equal((cut() as { share: number }).share, 0);
});

test("work that is over at once never says that it was under way", () => {
  const { copy, root, state, click, wait } = open();
  const said: (string | null)[] = [];
  root.observers.add((name) => name === "data-xpui-state" && said.push(state()));
  copy.setWorking(true);
  wait(60);
  copy.done();
  wait(0);
  assert.equal(click(), false);
  wait(1150);
  assert.deepEqual([...new Set(said.filter(Boolean)), state()], ["done", null]);
  assert.ok(click());
});

test("done fills it, stays for as long as it was told to, and closes", () => {
  const { copy, state, cut, busy, wait } = open({}, { holdMs: 800 });
  copy.setWorking(true, 0.5);
  wait(200);
  copy.done();
  wait(799);
  assert.deepEqual([state(), cut(), busy()], ["done", { grown: 0, share: 1, open: 0 }, [null, "true"]]);
  wait(1);
  assert.deepEqual([state(), cut(), busy()], [null, { grown: 0, share: 0, open: 0 }, [null, null]]);
});

test("failed keeps its colour without a gap, takes a press, and keeps saying so until the work shows again", () => {
  const { copy, state, cut, click, wait } = open();
  copy.setWorking(true, 0.6);
  wait(200);
  copy.fail();
  wait(10_000);
  assert.deepEqual([state(), cut(), click()], ["failed", { grown: 5, share: 0, open: 0 }, true]);
  copy.setWorking(true);
  assert.equal(state(), "failed");
  wait(150);
  assert.equal(state(), "working");
});

test("it says that the slice of the work is on its way back until the last of it is gone, so that its colour can stay", () => {
  const closes = (one: ReturnType<typeof open>): boolean => one.root.hasAttribute("data-xpui-closes");
  const ways: Readonly<Record<string, (one: ReturnType<typeof open>) => void>> = {
    "Saved is over": ({ copy, wait }) => (copy.done(), wait(0), mock.timers.tick(1150)),
    "called off": ({ copy, wait }) => (copy.setWorking(true), wait(150), copy.setWorking(false)),
    "something else was asked": ({ copy }) => (copy.done(), page.frames(6), copy.reset()),
  };
  for (const [way, end] of Object.entries(ways)) {
    const one = open();
    end(one);
    assert.ok(closes(one) && one.state() === null, way);
    let frames = 0;
    for (; closes(one); frames++) {
      assert.ok(Number(one.root.style.properties.get("--xpui-button-share")) > 0 || Number(one.root.style.properties.get("--xpui-button-breath")) > 0, `${way}: gone, and not said`);
      page.frames(1);
    }
    assert.ok(frames > 3, way);
    assert.deepEqual([one.cut(), one.breath()], [{ grown: 0, share: 0, open: 0 }, { breath: 0, aside: 0 }], way);
  }
  page.prefersReduced(true);
  const still = open();
  still.copy.done();
  mock.timers.tick(1150);
  assert.deepEqual([closes(still), still.state()], [false, null], "with less movement it is gone at once");
  const gone = open();
  gone.copy.done();
  gone.copy.destroy();
  assert.ok(!closes(gone));
});

test("setWorking(false) puts it back, and cuts neither the good nor the bad news short", () => {
  const { copy, state, cut, busy, wait } = open();
  copy.setWorking(true);
  wait(200);
  copy.setWorking(false);
  wait(0);
  assert.deepEqual([state(), cut(), busy()], [null, { grown: 0, share: 0, open: 0 }, [null, null]]);
  copy.done();
  copy.setWorking(false);
  assert.equal(state(), "done");
  copy.fail();
  copy.setWorking(false);
  assert.equal(state(), "failed");
});

test("resting is quiet, takes no press, and waits until the good news is over", () => {
  const { copy, state, cut, busy, click, pointer, wait } = open();
  copy.setResting(true);
  wait(0);
  pointer("pointerenter");
  wait(0);
  assert.deepEqual([state(), cut(), busy(), click()], ["resting", { grown: -9, share: 0, open: 0 }, [null, "true"], false]);
  copy.setResting(false);
  wait(0);
  assert.deepEqual([state(), cut(), click()], [null, { grown: 4, share: 0, open: 1 }, true]);
  copy.done();
  copy.setResting(true);
  assert.equal(state(), "done");
  wait(1150);
  assert.equal(state(), "resting");
});

test("caught halfway, it carries on from where it is", () => {
  const { copy, root } = open();
  const share = (): number => Number(root.style.properties.get("--xpui-button-share"));
  copy.setWorking(true, 0.9);
  mock.timers.tick(150);
  page.frames(12);
  const at = share();
  assert.ok(at > 0.1 && at < 0.8);
  copy.fail();
  page.frames(1);
  assert.ok(Math.abs(share() - at) < 0.1);
});

test("asked for less movement, waiting stands still and a share is there at once", () => {
  page.prefersReduced(true);
  const { copy, cut } = open();
  copy.setWorking(true);
  mock.timers.tick(150);
  const still = cut();
  mock.timers.tick(5000);
  assert.deepEqual(cut(), still);
  copy.setWorking(true, 0.4);
  assert.equal((cut() as { share: number }).share, 0.4);
  assert.equal(page.waiting(), 0);
});

test("a disabled button answers no press", () => {
  const { root, block, pointer } = open();
  root.disabled = true;
  pointer("pointerdown");
  assert.equal(block.lights.length, 0);
});

test("new words reach the slice when the next state begins", () => {
  const { copy, words, slice } = open();
  words.text = "Send";
  copy.setWorking(true);
  assert.deepEqual(slice.inside.map(({ text }) => text), ["Send"]);
});

test("a page can open with the button at work or failed", () => {
  const working = open({ "data-xpui-state": "working", "aria-busy": "true", "aria-disabled": "true" });
  assert.equal(working.click(), false);
  const failed = open({ "data-xpui-state": "failed" });
  assert.ok(failed.click());
  assert.equal(failed.state(), "failed");
});

test("destroy leaves nothing running and nothing behind", () => {
  const { copy, root, block, slice, pointer, state, wait } = open();
  pointer("pointerdown");
  copy.done();
  page.frames(2);
  copy.destroy();
  wait(5000);
  assert.deepEqual([state(), block.lights.length, slice.inside.length, root.style.properties.size, page.waiting()], [null, 0, 0, 0, 0]);
});

test("a button for another piece has no mount hook, and takes its own attributes", () => {
  const contained = buttonMarkup({ label: "Close", kind: "bare", className: "xpui-dialog__close", extra: { "aria-controls": "a" } }).toString();
  assert.ok(!/data-xpui="/.test(contained));
  assert.match(contained, /^<button class="xpui-button xpui-dialog__close" data-xpui-kind="bare" type="button" aria-controls="a">/);
  assert.match(buttonTag(attributes({}), { label: "a < b" }, "disabled").toString(), / disabled="".*a &lt; b/);
  assert.match(buttonMarkup({ label: "Save", state: "working" }).toString(), /data-xpui-state="working" type="button" aria-busy="true" aria-disabled="true"/);
});

test("the tick belongs to the words for done, and to no others", () => {
  const all = buttonMarkup({ label: "Save", working: "Saving", done: "Saved", failed: "Try again" }).toString();
  assert.equal(all.match(/__tick/g)!.length, 1);
  assert.match(all, /__done"><svg class="xpui-button__tick"/);
});

test("a call that comes after destroy does nothing, also when the button was mounted again meanwhile", () => {
  for (const late of ["done", "fail", "setWorking", "setResting", "reset"] as const) {
    const { root, copy, state, busy, click, wait } = open();
    copy.setWorking(true);
    wait(150);
    copy.destroy();
    assert.deepEqual([state(), busy()], [null, [null, null]], "as it was written");
    const next = mount(asRoot(root));
    copy[late](true);
    wait(0);
    assert.deepEqual([state(), busy(), click(), page.waiting()], [null, [null, null], true, 0], late);
    next.destroy();
  }
});

test("reset goes back from any state, and the next press counts", () => {
  for (const way of ["unseen", "working", "done", "failed"]) {
    const { copy, state, busy, cut, click, wait } = open();
    copy.setWorking(true);
    if (way !== "unseen") wait(150);
    if (way === "done") copy.done();
    if (way === "failed") copy.fail();
    copy.reset();
    assert.deepEqual([state(), busy(), click()], [null, [null, null], true], way);
    wait(5000);
    assert.deepEqual([state(), cut(), page.waiting()], [null, { grown: 0, share: 0, open: 0 }, 0], way);
  }
});

test("its demo can be stopped anywhere, and leaves the button at rest", async () => {
  await checkDemo(demo, () => {
    freshPage();
    const { copy, root, state, busy, cut, breath, click } = open();
    return { page, copy, use: click, look: () => [state(), busy(), ...(state() === "done" ? ["all slice", root.style.properties.get("--xpui-button-share")] : [cut(), breath()]), root.getAttribute("data-xpui-held")] };
  });
});

test("only a word of 14 letters or more may be broken, whichever state it belongs to", () => {
  const isLong = (words: object): boolean => / data-xpui-long=""/.test(buttonMarkup({ label: "Save", ...words }).toString());
  assert.deepEqual([{}, { done: "Everything is saved now" }, { label: "Datenschutzeinstellungen" }, { failed: "Geschwindigkeitsbegrenzung" }].map(isLong), [false, false, true, true]);
});

test("a share that arrives while it says that the work is done is ignored", () => {
  const { copy, state, click, wait } = open();
  copy.setWorking(true, 0.5);
  wait(150);
  copy.done();
  copy.setWorking(true, 0.9);
  wait(1150);
  assert.deepEqual([state(), click()], [null, true]);
});

test("destroy forgets a failure that the server sent, once the work went well", () => {
  const { copy, state, wait } = open({ "data-xpui-state": "failed" });
  copy.setWorking(true);
  wait(150);
  copy.done();
  wait(1150);
  copy.destroy();
  assert.equal(state(), null);
});

test("destroy forgets what the server sent as soon as the work has failed", () => {
  const { root, copy, state, click, wait } = open({ "data-xpui-state": "working" });
  copy.fail();
  wait(0);
  copy.destroy();
  assert.equal(state(), null);
  const next = mount(asRoot(root));
  assert.ok(click());
  next.destroy();
});

test("a state without words of its own leaves the label where it is", () => {
  const css = readFileSync(join(import.meta.dirname, "button.css"), "utf8").replace(/\/\*[^]*?\*\//g, "");
  const touching = css.split(/[{}]/).flatMap((part) => part.split(/,(?![^()]*\))/)).map((selector) => selector.trim()).filter((selector) => /data-xpui-state.*__label$/.test(selector));
  assert.equal(touching.length, 8, "four states hide it, and the same four move it");
  for (const selector of touching) assert.match(selector, /^\.xpui-button\[data-xpui-state="(\w+)"\]:has\(\.xpui-button__\1\) \.xpui-button__label$/);
});

test("what can't be taken back has the colour of trouble on its slice in every state, and the accent in none", () => {
  const css = readFileSync(join(import.meta.dirname, "button.css"), "utf8").replace(/\/\*[^]*?\*\//g, "");
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector, body]) => selector!.includes('[data-xpui-tone="trouble"]') && body!.includes("--xpui-cut-color"));
  assert.ok(rules.every(([, , body]) => /--xpui-cut-color: [^;]*var\(--xpui-trouble\)/.test(body!)));
  for (const state of ['[data-xpui-state="working"]', '[data-xpui-state="done"]', "[data-xpui-closes]"]) {
    assert.equal(rules.filter(([, selector]) => selector!.replace(/:not\([^)]*\)/g, "").includes(state)).length, 1, state);
  }
});

test("cloned from a template it can be mounted and used before it is on the page", () => {
  const { defaultView, documentElement } = own;
  Object.assign(own, templateDocument);
  const { copy, state, cut, wait } = open();
  copy.done();
  wait(0);
  Object.assign(own, { defaultView, documentElement });
  copy.reset();
  copy.setWorking(true, 0.5);
  wait(150);
  assert.deepEqual([state(), cut()], ["working", { grown: 0, share: 0.5, open: 0 }]);
  copy.destroy();
});

test("one of a pair has no slice at rest and none when you come near or press; it comes in for the work, and goes again", () => {
  const { copy, cut, pointer, wait } = open({ "data-xpui-slice": "none" });
  for (const type of ["pointerenter", "pointerdown"]) {
    pointer(type);
    wait(100);
    assert.deepEqual(cut(), { grown: 0, share: 0, open: 0 }, `${type}: nothing has moved`);
  }
  copy.setWorking(true, 0.4);
  wait(150);
  assert.deepEqual(cut(), { grown: 0, share: 0.4, open: 0 });
  copy.done();
  wait(1150);
  assert.deepEqual(cut(), { grown: -9, share: 0, open: 0 });
  copy.setWorking(true);
  wait(150);
  copy.fail();
  wait(0);
  assert.deepEqual(cut(), { grown: 0, share: 0, open: 0 }, "what failed keeps its sign");
  copy.reset();
  wait(0);
  assert.deepEqual(cut(), { grown: -9, share: 0, open: 0 });
});

test("the two switches are written only where they are asked for", () => {
  assert.match(String(buttonMarkup({ label: "Delete", slice: "none", tone: "trouble" })), /^<button class="xpui-button" data-xpui-slice="none" data-xpui-tone="trouble" /);
  assert.doesNotMatch(String(buttonMarkup({ label: "Save" })), /data-xpui-(slice|tone)/);
});

test("the gap has closed before the growing slice comes to the words", () => {
  const css = readFileSync(join(import.meta.dirname, "button.css"), "utf8");
  const formula = css.match(/--xpui-cut-gap: (clamp\(.*\));/)![1]!;
  const gapAt = (share: number, width: number, end: number): number => {
    const values: Record<string, number> = { "button-end": end, "button-share": share, "button-open": 1, "button-gap": 3 };
    const sum = formula.replace(/var\(--xpui-([\w-]+)(?:, 0)?\)/g, (_, name: string) => String(values[name])).replaceAll("100%", String(width)).replace(/(\d)px/g, "$1");
    return Function("clamp", `return ${sum}`)((least: number, value: number, most: number) => Math.max(least, Math.min(value, most))) as number;
  };
  // the words begin this far from the edge, in the two sizes
  for (const end of [29, 26]) {
    for (const width of [64, 120, 320]) {
      assert.equal(gapAt(0, width, end), 3, "open as it begins");
      for (let slice = 0; slice <= width; slice++) {
        const gap = gapAt(slice / width, width, end);
        if (slice < end) assert.ok(slice + gap <= end, `${slice}px of ${width}px: the gap goes ${slice + gap - end}px into the words`);
        else assert.equal(gap, 0, `${slice}px of ${width}px: no gap under the words`);
      }
    }
  }
});
