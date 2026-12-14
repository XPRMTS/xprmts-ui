import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage, type FakePage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { releaseBoards, SAMPLE_RELEASES, shortDate, spokenDate, usDate } from "./markup.ts";
import { piece } from "./piece.ts";
import { FULL, MOVING, mount, SHARE } from "./release-notes.ts";

// ---------------------------------------------------------------- the markup

const page = (values: Record<string, unknown> = {}): string => render(piece, values, "html");
const boards = (markup: string): string[] => markup.split('<li class="xpui-release-notes__board"').slice(1);

test("dates are written as in the US, and said in words", () => {
  assert.equal(usDate("2026-12-08"), "12/08/2026");
  assert.equal(usDate("2026-01-31"), "01/31/2026");
  assert.equal(shortDate("2026-12-08"), "Dec 8, 2026");
  assert.equal(spokenDate("2026-12-08"), "December 8, 2026");
  for (const wrong of ["2026-02-30", "2026-13-01", "12/08/2026", "2026-1-5", ""]) assert.throws(() => usDate(wrong), RangeError, wrong);
});

test("the newest board stands open and carries the latest mark; the others are shut, each its own details", () => {
  const all = boards(page());
  assert.equal(all.length, 4);
  assert.match(all[0]!, /^ data-xpui-latest><details class="xpui-release-notes__slate" open>/);
  for (const shut of all.slice(1)) {
    assert.match(shut, /^><details class="xpui-release-notes__slate">/);
    assert.doesNotMatch(shut, /data-xpui-latest|\bopen\b|name=/);
  }
});

test("every release's notes are in the markup, for no script and for find in page", () => {
  const markup = page();
  for (const { version, date, changes } of SAMPLE_RELEASES) {
    assert.ok(markup.includes(`>${version}<`), version);
    assert.ok(markup.includes(`<time class="xpui-release-notes__date" datetime="${date}">${shortDate(date)}</time>`), date);
    for (const { words } of changes) assert.ok(markup.includes(`>${words}<`), words);
  }
});

test("each head is named in words: version, latest, the day, how many changes", () => {
  const markup = page();
  assert.ok(markup.includes('aria-label="Version 2.4.0, latest, December 8, 2026, 3 changes"'));
  assert.ok(markup.includes('aria-label="Version 2.3.1, November 19, 2026, 2 changes"'));
  assert.ok(markup.includes('<span class="xpui-release-notes__tag">2 changes</span>'));
  const one = releaseBoards([{ version: "1.0.0", date: "2026-01-02", changes: [{ kind: "Added", words: "A start." }] }]).toString();
  assert.ok(one.includes("1 change\""), "one change is singular");
});

test("the count shows that many releases, newest first, and the stick is drawn only by the styles", () => {
  assert.equal(boards(page({ count: 3 })).length, 3);
  assert.equal(boards(page({ count: 1 })).length, 1);
  assert.ok(page({ count: 3 }).includes('data-xpui-count="3"'));
  assert.equal(page().match(/<span class="xpui-release-notes__stick" aria-hidden="true"><\/span>/g)?.length, 4);
});

test("words from the page are text, never markup", () => {
  const sly = releaseBoards([{ version: "<b>1</b>", date: "2026-01-02", changes: [{ kind: "Added", words: "<img src=x>" }] }]).toString();
  assert.doesNotMatch(sly, /<b>|<img/);
});

test("a long version wraps in its own column; the tag and the date never shrink, break or sit on each other", () => {
  const css = readFileSync(new URL("./release-notes.css", import.meta.url), "utf8");
  const rule = (selector: string): string => css.match(new RegExp(`${selector.replaceAll(".", "\\.")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  // a 1fr column that may shrink to nothing is what drew "LATEST" over the date for "15.1.0-canary.12"
  assert.match(rule(".xpui-release-notes__head"), /grid-template-columns: auto minmax\(max-content, 1fr\) auto/);
  assert.match(rule(".xpui-release-notes__number"), /overflow-wrap: anywhere/);
  assert.match(rule(".xpui-release-notes__date"), /white-space: nowrap/);
  assert.match(css.slice(css.indexOf(".xpui-release-notes__tag,")), /^[^}]*white-space: nowrap/);
  assert.match(css.slice(css.indexOf("max-width: 299px")), /minmax\(max-content, 1fr\)/);
});

// ---------------------------------------------------------------- the module, on a page with a hand-turned clock

/** A details element, as much as the module asks of one. The browser fires "toggle" later, after the change. */
class Slate extends EventTarget {
  readonly attributes = new Map<string, string>();
  readonly properties = new Map<string, string>();
  readonly style = {
    setProperty: (name: string, value: string): void => void this.properties.set(name, value),
    removeProperty: (name: string): void => void this.properties.delete(name),
    getPropertyValue: (name: string): string => this.properties.get(name) ?? "",
  };
  readonly summary = new EventTarget();
  readonly notes = { getBoundingClientRect: () => ({ height: 72 }) };
  #open: boolean;
  readonly later: (task: () => void) => void;
  constructor(open: boolean, later: (task: () => void) => void) {
    super();
    this.#open = open;
    this.later = later;
  }
  get open(): boolean {
    return this.#open;
  }
  set open(on: boolean) {
    if (on === this.#open) return;
    this.#open = on;
    this.later(() => this.dispatchEvent(new Event("toggle")));
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }
  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }
  /** The style attribute reads empty once nothing is set on it, as in a browser. */
  getAttribute(name: string): string | null {
    return name === "style" ? [...this.properties].map(([k, v]) => `${k}: ${v};`).join(" ") : (this.attributes.get(name) ?? null);
  }
  querySelector(selector: string): unknown {
    if (selector === ".xpui-release-notes__stick") return { getBoundingClientRect: () => ({ width: 318 }) };
    return selector === "summary" ? this.summary : selector === ".xpui-release-notes__notes" ? this.notes : null;
  }
}

function open(opened = [true, false, false]) {
  const fake: FakePage = openPage();
  const tasks: (() => void)[] = [];
  const root = fake.add();
  const slates = opened.map((on) => new Slate(on, (task) => tasks.push(task)));
  Object.assign(root, { querySelectorAll: (selector: string) => (selector === ".xpui-release-notes__slate" ? slates : []) });
  const copy = mount(asRoot(root));
  /** Each board: open, moving, and how far, as text. */
  const look = (): string[] => slates.map((s) => `${s.open ? "open" : "shut"}${s.hasAttribute(MOVING) ? ` moving ${s.properties.get(SHARE)}` : ""}${s.properties.size && !s.hasAttribute(MOVING) ? " (left styles)" : ""}`);
  return {
    page: fake,
    copy,
    slates,
    look,
    /** The browser runs what it put off, such as the toggle events. */
    later: (): void => void tasks.splice(0).forEach((task) => task()),
    press(i: number): Event {
      const click = new Event("click", { cancelable: true });
      slates[i]!.summary.dispatchEvent(click);
      return click;
    },
  };
}

const share = (slate: Slate): number => Number(slate.properties.get(SHARE));

function settle(fake: FakePage, later: () => void): number {
  let frames = 0;
  while (fake.waiting() > 0 && frames < 400) {
    fake.frames(1);
    later();
    frames++;
  }
  return frames;
}

test("mounted, it changes nothing and asks for no frame: idle is zero", () => {
  const { page: fake, look } = open();
  assert.deepEqual(look(), ["open", "shut", "shut"]);
  assert.equal(fake.waiting(), 0);
});

test("a shut board opens at once under the notes, its edge uncovers them, and it rests open with nothing left behind", () => {
  const { page: fake, slates, look, press, later } = open();
  const click = press(1);
  assert.ok(click.defaultPrevented, "the browser's own toggle is ours to draw");
  assert.equal(slates[1]!.open, true, "the notes are laid out before the edge moves");
  assert.equal(slates[1]!.properties.get(FULL), "72px");
  assert.equal(share(slates[1]!), 0);
  const seen: number[] = [];
  while (fake.waiting() > 0 && seen.length < 400) {
    fake.frames(1);
    later();
    if (slates[1]!.hasAttribute(MOVING)) seen.push(share(slates[1]!));
  }
  assert.ok(seen.length > 5, `it moves over frames (${seen.length})`);
  assert.ok(seen.every((v, i) => i === 0 || v >= seen[i - 1]!), "only ever further open");
  assert.ok(seen.every((v) => v >= 0 && v <= 1));
  assert.deepEqual(look(), ["open", "open", "shut"], "two boards open, each on its own");
});

test("an open board stays open while its edge comes home, and shuts only then", () => {
  const { page: fake, slates, look, press, later } = open();
  press(0);
  assert.equal(slates[0]!.open, true);
  fake.frames(3);
  assert.equal(slates[0]!.open, true, "still open while it moves");
  assert.ok(share(slates[0]!) < 1 && share(slates[0]!) > 0);
  settle(fake, later);
  assert.deepEqual(look(), ["shut", "shut", "shut"]);
});

test("two presses before the next frame restore the starting state", () => {
  const { page: fake, look, press, later } = open();
  for (const index of [0, 1]) {
    press(index);
    press(index);
    assert.deepEqual(look(), ["open", "shut", "shut"]);
  }
  settle(fake, later);
  assert.deepEqual(look(), ["open", "shut", "shut"]);
});

test("pressed again halfway, it turns back from where it is, without a jump", () => {
  const { page: fake, slates, look, press, later } = open();
  press(2);
  fake.frames(5);
  const there = share(slates[2]!);
  assert.ok(there > 0.05 && there < 0.95, `halfway (${there})`);
  press(2);
  fake.frames(1);
  later(); // the toggle from the first press comes late, and is not taken for the page's
  assert.ok(Math.abs(share(slates[2]!) - there) < 0.2, "it carries on from there");
  settle(fake, later);
  assert.deepEqual(look(), ["open", "shut", "shut"]);
});

test("with less motion a press lands at once, in the same frame", () => {
  const { page: fake, look, press, later } = open();
  fake.prefersReduced(true);
  press(1);
  later();
  assert.deepEqual(look(), ["open", "open", "shut"]);
  assert.equal(fake.waiting(), 0);
  press(0);
  later();
  assert.deepEqual(look(), ["shut", "open", "shut"]);
});

test("find in page, a link or the page opening or shutting a board stands at once, also halfway", () => {
  const { page: fake, slates, look, press, later } = open();
  slates[2]!.open = true; // as the browser does for find in page
  later();
  assert.deepEqual(look(), ["open", "shut", "open"]);
  press(1);
  fake.frames(3);
  later();
  slates[1]!.open = false; // the page shuts it while it opens
  later();
  assert.deepEqual(look(), ["open", "shut", "open"]);
  settle(fake, later);
  assert.deepEqual(look(), ["open", "shut", "open"]);
});

test("a held Enter or Space turns nothing more", () => {
  const { slates } = open();
  for (const key of ["Enter", " "]) {
    const held = Object.assign(new Event("keydown", { cancelable: true }), { key, repeat: true });
    slates[1]!.summary.dispatchEvent(held);
    assert.ok(held.defaultPrevented, key);
    const first = Object.assign(new Event("keydown", { cancelable: true }), { key, repeat: false });
    slates[1]!.summary.dispatchEvent(first);
    assert.ok(!first.defaultPrevented, `${key}: the first press is the browser's`);
  }
});

test("destroy at rest leaves every board as it was; halfway it lands where it was going; after it nothing listens", () => {
  const still = open();
  still.copy.destroy();
  assert.deepEqual(still.look(), ["open", "shut", "shut"]);
  assert.equal(still.slates[0]!.attributes.size + still.slates[0]!.properties.size, 0);

  const halfway = open();
  halfway.press(1);
  halfway.page.frames(3);
  halfway.copy.destroy();
  halfway.later();
  assert.deepEqual(halfway.look(), ["open", "open", "shut"]);
  for (const slate of halfway.slates) assert.equal(slate.attributes.size + slate.properties.size, 0);
  assert.ok(!halfway.press(2).defaultPrevented, "the browser's own details again");
  assert.equal(halfway.page.waiting() <= 1, true);
});

test("its demo has nothing to play or answer, and says why", () =>
  checkDemo(demo, () => {
    const one = open();
    return { page: one.page, copy: one.copy, look: one.look };
  }));
