import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, FakeElement, openPage, type FakePage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { mount, sizeOf } from "./rolling-number.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** The little of a page that it asks for: spans in spans. */
class Span extends FakeElement {
  className = "";
  textContent = "";
  parts: Span[] = [];
  around: Span | undefined;
  append(part: Span): void {
    this.parts.push(part);
  }
  prepend(part: Span): void {
    this.parts.unshift(part);
    part.around = this;
  }
  after(next: Span): void {
    const { parts } = (next.around = this.around!);
    parts.splice(parts.indexOf(this) + 1, 0, next);
  }
  replaceWith(next: Span): void {
    const { parts } = (next.around = this.around!);
    parts.splice(parts.indexOf(this), 1, next);
  }
  remove(): void {}
}

function number(first = "1,284"): { page: FakePage; copy: ReturnType<typeof mount>; said: Span; seen(): string; places(): Span[]; digits(): number[]; soft(): number[]; pass(ms: number, look?: () => void): void } {
  const page = openPage();
  const root = Object.assign(new Span(page.html.ownerDocument, {}, page.html), { matches: () => false });
  const said = Object.assign(new Span(page.html.ownerDocument), { textContent: first });
  root.children[".xpui-rolling-number__said"] = said;
  Object.assign(page.html.ownerDocument, { createElement: () => new Span(page.html.ownerDocument) });
  const copy = mount(asRoot(root));
  const there = (): Span[] => root.parts[0]!.parts.filter((place) => !place.hasAttribute("data-xpui-gone"));
  const at = ({ parts: [, shown] }: Span): string | undefined => shown!.style.properties.get("--xpui-rolling-number-digit");
  return {
    page, copy, said,
    places: there,
    /** What can be read: the digit each strip stands on, or the sign. */
    seen: () => there().map((place) => at(place) ?? place.parts[1]!.textContent).join(""),
    /** Where the digits are, from the last one. 9.5 is halfway from 9 to 0. */
    digits: () => there().map(at).filter((digit) => digit !== undefined).map(Number).reverse(),
    /** The places that are soft above and below, counted from the right. */
    soft: () => [...there()].reverse().flatMap((place, i) => (place.hasAttribute("data-xpui-turns") ? [i] : [])),
    pass(ms, look) {
      for (let i = 0; i < ms; i += 5) {
        mock.timers.tick(5);
        page.frames(1, 5);
        look?.();
      }
    },
  };
}

/** The way a digit has gone since it was last asked, a step at a time: more than half a turn in a frame would be the other way round. */
function way(from: number, to: number): number {
  return ((to - from + 15) % 10) - 5;
}

test("it shows each number as it was written, longer or shorter", () => {
  const { page, copy, seen, pass } = number();
  assert.equal(seen(), "1,284");
  for (const next of ["1,307", "12,960", "7", "99.50", "1,284"]) {
    copy.set(next);
    pass(1500);
    assert.equal(page.waiting(), 0, "at rest nothing runs");
    assert.equal(seen(), next);
  }
});

/** Every digit that moves goes one way only, and never shows one that isn't between the old and the new. */
function rolls(from: string, to: string, steps: readonly number[]): void {
  const { copy, seen, digits, pass } = number(from);
  let last = digits();
  const gone = last.map(() => 0);
  copy.set(to);
  pass(1500, () => {
    const now = digits();
    last.forEach((was, i) => {
      if (now[i] === undefined || i >= steps.length) return; // the last one had no digit there
      const step = way(was, now[i]);
      assert.ok(step * steps[i]! >= -1e-6, `${from} to ${to}: digit ${i} from the right turns round, ${was} to ${now[i]}`);
      gone[i]! += step;
    });
    last = now;
  });
  assert.equal(seen(), to);
  steps.forEach((step, i) => assert.ok(Math.abs(gone[i]! - step) < 0.01, `${from} to ${to}: digit ${i} from the right went ${gone[i]}, not ${step}`));
}

test("more rolls forward, from 9 straight on to 0, and less rolls back", () => {
  rolls("9", "10", [1]);
  rolls("99", "100", [1, 1]);
  rolls("9", "12", [3]);
  rolls("842", "1,046", [4, 0, 2]);
  rolls("10", "9", [-1]);
  rolls("1,046", "842", [-4, 0, -2]);
  rolls("9.95", "10.05", [0, 1, 1]);
});

test("through zero the digits go by themselves", () => {
  rolls("-2", "-1", [-1]);
  rolls("-1", "0", [-1]);
  rolls("0", "-1", [1]);
  rolls("-2", "+3", [1]);
  rolls("\u221210", "\u22129", [-1]);
});

test("changed halfway, also back again, it goes on from where it is", () => {
  const { copy, page, seen, digits, pass } = number("9");
  let last = digits()[0]!;
  const smooth = (): void => {
    const now = digits()[0]!;
    assert.ok(Math.abs(way(last, now)) < 0.35, `${last} to ${now}`);
    last = now;
  };
  copy.set(10);
  pass(60, smooth);
  assert.ok(last > 9 && last < 10, String(last));
  copy.set(9);
  pass(1500, smooth);
  assert.equal(seen(), "9");
  copy.set(10);
  pass(60, smooth);
  copy.set(13);
  pass(60, smooth);
  copy.set(8);
  pass(1500, smooth);
  assert.deepEqual([seen(), page.waiting()], ["8", 0]);
});

test("changed back before the first frame of a digit, it still lands on the last number", () => {
  for (const [there, away] of [["19", "20"], ["1,284", "1,294"], ["248", "258"]] as const) {
    for (const wait of [0, 20, 44, 45, 60, 100, 200]) {
      const { copy, page, seen, soft, pass } = number(there);
      copy.set(away);
      mock.timers.tick(wait); // a busy page: the timers run, and no frame comes
      copy.set(there);
      pass(1500);
      assert.deepEqual([seen(), soft(), page.waiting()], [there, [], 0], `${there} to ${away} and back after ${wait} ms`);
    }
  }
});

test("a digit in front that comes back begins with its own, and doesn't roll there from the one it had in another number", () => {
  const { copy, seen, digits, pass } = number("1,307");
  copy.set("99");
  pass(1500);
  copy.set("100");
  assert.equal(digits()[2], 1);
  pass(1500, () => assert.equal(digits()[2], 1));
  assert.equal(seen(), "100");
  copy.set("1,842");
  assert.equal(digits()[3], 1);
  pass(1500);
  assert.equal(seen(), "1,842");
});

test("only what rolls is soft at its edges, and at rest nothing is", () => {
  const { copy, soft, pass } = number("-$1,284.5");
  assert.deepEqual(soft(), []);
  copy.set("-$1,285.5");
  pass(150);
  assert.deepEqual(soft(), [2], "the third from the right, and no sign");
  pass(1500);
  assert.deepEqual(soft(), []);
});

test("a sign in front moves over when a digit is added, and stays the same one", () => {
  for (const [from, to] of [["-9", "-10"], ["\u20ac9,999", "\u20ac10,000"], ["-$99.50", "-$100.50"]] as const) {
    const { copy, places, seen, pass } = number(from);
    const signs = places().slice(0, from.search(/\d/));
    for (const next of [to, from, to]) {
      copy.set(next);
      assert.deepEqual(places().slice(0, signs.length).map((sign, i) => sign === signs[i]), signs.map(() => true), `${from} to ${next}`);
      pass(1500);
      assert.equal(seen(), next);
    }
  }
});

test("after a thousand steps it is the same strip, between 0 and 9", () => {
  const { copy, seen, digits, pass } = number("0");
  for (let i = 1; i <= 1000; i++) {
    copy.set(i);
    pass(20);
    for (const digit of digits()) assert.ok(digit >= 0 && digit < 10);
  }
  pass(1500);
  assert.deepEqual([seen(), digits()], ["1000", [0, 0, 0, 1]]);
});

test("a number is read as it is written", () => {
  for (const [written, size] of [["1,284", 1284], ["1.284,50", 1284.5], ["12 960", 12960], ["99.50", 99.5], ["-3", 3], ["1,234,567", 1234567], ["0.5", 0.5], ["+7", 7], ["1.2345", 1.2345]] as const) assert.equal(sizeOf(written), size);
});

test("a screen reader hears only the last of several", () => {
  const { copy, said } = number();
  for (const next of [1285, 1286, 1287]) {
    copy.set(next);
    mock.timers.tick(300);
    assert.equal(said.textContent, "1,284");
  }
  mock.timers.tick(700);
  assert.equal(said.textContent, "1287");
});

test("its demo can be stopped anywhere, and leaves the number as it was", () =>
  checkDemo(demo, () => {
    const { page, copy, seen } = number();
    return { page, copy, look: seen };
  }));
