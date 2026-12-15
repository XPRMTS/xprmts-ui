import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { render } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { asRoot, openHeld, startClock, type Held, type Part } from "./fake-page.ts";
import { piece } from "./piece.ts";
import { blade, HIDE, mount, SHOW, turn } from "./private-balance.ts";

const AMOUNT = "$7,351.42";
const finger = { pointerType: "touch" };

beforeEach(startClock);
afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

const markup = render(piece, {}, "html");
type Balance = ReturnType<typeof mount>;

interface Open extends Held {
  readonly copy: Balance;
  readonly slice: Part;
  readonly size: { width: number };
  shown(): boolean;
  /** How far each blade stands open, from the first to the last. */
  blades(): number[];
  press(more?: object): void;
  letGo(more?: object): void;
}

/** A card of 314 by 176, or as wide as asked, in which each letter of an amount is 30 wide. */
function open({ width = 314, scale = 1, amount = AMOUNT as string | undefined } = {}): Open {
  const size = { width };
  const its = openHeld(markup, "private-balance", (part) => {
    const is = (end: string): boolean => part.matches(`.xpui-private-balance__${end}`);
    if (is("hold")) return { left: 12, top: 116, width: size.width - 24, height: 48 };
    if (is("show")) return { left: size.width - 50, top: 15, width: 32, height: 18 };
    if (is("line")) return { left: 19, top: 45, width: size.width - 40, height: 60 };
    if (is("figure") || is("sign")) return { width: part.textContent.length * 30, height: 54 };
    return { left: 0, top: 0, width: size.width, height: 176 };
  }, scale);
  const copy = mount(asRoot(its.root));
  its.resize();
  if (amount !== undefined) copy.set(amount);
  const slice = its.part("hold");
  return {
    ...its, copy, slice, size,
    shown: () => its.part("figure").textContent !== "",
    blades: () => its.root.querySelectorAll(".xpui-private-balance__blade").map((one) => Number(one.style.properties.get("--xpui-private-balance-open") ?? 1)),
    press: (more = {}) => void its.pointer("pointerdown", slice, 100, 140, more),
    letGo(more = {}) {
      its.pointer("pointerup", slice, 100, 140, more);
      its.pointer("click", slice, 100, 140, { detail: 1 });
    },
  };
}

const state = (its: Held): string | null => its.root.getAttribute("data-xpui-state");
const isNowhere = (its: Held, what: string): void => {
  assert.ok(!its.root.textContent.includes(AMOUNT), `${what}: not in the page`);
};
/** Never written, not for a moment: neither as text, nor in an attribute or a style. */
const wasNever = (its: Held, what: string): void => assert.deepEqual(its.written.filter((text) => text.includes("7,351") || text.includes("7351")), [], what);
const rest = (its: Open): void => {
  its.wait(4000);
  assert.deepEqual([state(its), its.shown(), its.page.waiting()], ["rest", false, 0]);
  isNowhere(its, "at rest");
};

// ---- privacy

test("the amount has no place in the markup, and the piece never writes one that was not given", () => {
  assert.doesNotMatch(markup, /1,234|data-xpui-value/);
  const its = open({ amount: undefined });
  its.copy.set(AMOUNT);
  its.wait(1000);
  wasNever(its, "at rest, and given");
});

test("after a tap of 20, 100 and 240ms the amount was never in the page, by mouse, finger, pen and key", () => {
  for (const ms of [20, 100, 240]) for (const by of ["mouse", "touch", "pen", "Enter", " "]) {
    const its = open();
    if (by.length > 1 && by !== "Enter") {
      its.press({ pointerType: by });
      its.wait(ms);
      its.letGo({ pointerType: by });
    } else {
      its.slice.focus();
      its.key("keydown", by);
      its.wait(ms);
      its.key("keyup", by);
    }
    assert.equal(state(its), "tap", `${by}, ${ms}ms`);
    its.wait(1000);
    wasNever(its, `${by}, ${ms}ms`);
    rest(its);
    wasNever(its, `${by}, ${ms}ms, and later`);
  }
});

test("the light answers long before the amount comes, and a flick that scrolls shows neither", () => {
  for (const pointerType of ["mouse", "touch"]) {
    const its = open();
    its.press({ pointerType });
    its.wait(pointerType === "touch" ? 80 : 10);
    assert.equal(its.slice.querySelector(".xpui-light")?.getAttribute("data-xpui-lit"), "held", pointerType);
    its.wait(150 - (pointerType === "touch" ? 80 : 10));
    assert.equal(state(its), "held");
    wasNever(its, `${pointerType}, after 150ms`);
  }
  const its = open();
  its.press(finger);
  its.wait(30);
  its.pointer("pointermove", its.slice, 100, 130, finger);
  its.pointer("pointercancel", its.slice, 100, 120, finger);
  its.wait(500);
  assert.equal(its.slice.querySelector(".xpui-light"), null);
  assert.equal(state(its), "rest");
  wasNever(its, "a flick");
});

test("a scroll that begins before the 250ms are over wins, and after that the thumb may drift", () => {
  const early = open();
  early.press(finger);
  early.wait(200);
  early.pointer("pointermove", early.slice, 100, 130, finger);
  early.wait(500);
  assert.equal(state(early), "rest", "and it doesn't ask for a longer hold: it was none");
  wasNever(early, "scrolled after 200ms");

  const its = open();
  its.press(finger);
  its.wait(300);
  for (const y of [130, 120, 160]) its.pointer("pointermove", its.slice, 100, y, finger);
  its.wait(300);
  assert.equal(state(its), "open");
  its.pointer("pointermove", its.slice, 100, 190, finger);
  assert.equal(state(its), "rest", "more than 24px off");
  rest(its);
});

test("held, the amount comes after 250ms and goes when the blades are back", () => {
  const its = open();
  its.press();
  its.wait(240);
  assert.equal(its.shown(), false);
  its.wait(40);
  assert.ok(its.shown());
  assert.equal(state(its), "open");
  its.wait(1000);
  its.letGo();
  assert.equal(state(its), "rest", "no word about holding longer");
  assert.match(its.part("state").textContent, /^Balance, hidden$/);
  its.wait(600);
  isNowhere(its, "0.6s after letting go");
  rest(its);
});

test("it is gone at once when nobody looks any more: window, page, focus, and taken off the page", () => {
  const ways: Readonly<Record<string, (its: Open) => void>> = {
    window: (its) => void its.view.dispatchEvent(new Event("blur")),
    page: (its) => {
      Object.assign(its.own, { visibilityState: "hidden" });
      its.own.dispatchEvent(new Event("visibilitychange"));
    },
    focus: (its) => its.outside.focus(),
    "off the page": (its) => its.root.remove(),
    destroyed: (its) => its.copy.destroy(),
  };
  for (const [name, go] of Object.entries(ways)) {
    for (const how of ["held", "kept"]) {
      const its = open();
      its.slice.focus();
      if (how === "held") its.key("keydown", " ");
      else its.click(its.part("show"));
      its.wait(800);
      assert.ok(its.shown(), `${name}, ${how}`);
      go(its);
      isNowhere(its, `${name}, ${how}`);
      its.wait(3000);
      assert.equal(its.page.waiting(), 0);
      isNowhere(its, `${name}, ${how}, later`);
    }
  }
});

test("the blades are the same for every amount and every width, and a figure is only written when it has settled", () => {
  const counts = [256, 314, 432].flatMap((width) => ["$1.00", "$1,234,567,890.12"].map((amount) => open({ width, amount }).blades().length));
  assert.deepEqual(new Set(counts).size, 1, `${counts}`);
  const its = open({ amount: "$888,888,888.88" });
  mock.method(Math, "random", () => 0.15); // every figure that only turns is a one
  its.press();
  its.wait(340);
  const early = its.part("figure").textContent;
  assert.match(early, /^\$[81]{3},/);
  assert.ok(early.includes("1"), early);
  its.wait(1600);
  assert.equal(its.part("figure").textContent, "$888,888,888.88");
});

test("one after another: no figure opens while a blade still stands over it, and the first settles first", () => {
  for (let at = 0; at <= 1.74; at += 0.01) {
    for (const end of [0.1, 0.4, 0.75, 1]) {
      const { open: isOpen } = turn(end, at);
      if (isOpen > 0.001) for (let middle = end; middle >= 0; middle -= 0.05) assert.equal(blade(middle, at), 0, `${end} at ${at}`);
    }
    assert.ok(turn(0.1, at).settled >= turn(0.8, at).settled);
  }
  const last = turn(1, 1.74);
  assert.ok(last.settled === 1 && last.stage === 2 && Math.abs(last.open - 1) < 1e-9);
});

// ---- what people do

test("held, the blades close from the first to the last; let go halfway, they are all back", () => {
  const its = open();
  its.press();
  its.wait(50);
  const lit = its.root.querySelectorAll(".xpui-private-balance__blade").map((one) => Number(one.style.properties.get("--xpui-private-balance-lit")));
  assert.ok(lit[4]! > lit[0]! && lit[4]! > lit[13]!, `lit where the finger is: ${lit}`);
  its.wait(190);
  assert.ok(its.blades().every((one) => one === 1), "they only light up at first");
  its.wait(150);
  const half = its.blades();
  assert.ok(half[0]! < 0.1 && half[13] === 1, `${half}`);
  its.letGo();
  its.wait(1200);
  assert.deepEqual([new Set(its.blades()).size, its.blades()[0], its.shown()], [1, 1, false]);
});

test("a long amount is set smaller and the card keeps its size", () => {
  const its = open({ amount: "$12,345,678.90" });
  its.copy.show();
  const fit = Number(its.part("figure").style.properties.get("--xpui-private-balance-fit"));
  assert.ok(Math.abs(fit - 274 / 420) < 0.001, `${fit}`);
  its.copy.set("$5.00");
  assert.equal(its.part("figure").style.properties.has("--xpui-private-balance-fit"), false);
  its.size.width = 120;
  its.copy.set(AMOUNT);
  its.resize();
  assert.ok(Number(its.part("figure").style.properties.get("--xpui-private-balance-fit")) < 0.4, "measured again in a narrower place");
});

test("Show keeps it open until Hide or until the focus leaves, and holding does nothing meanwhile", () => {
  const its = open();
  const [show, said] = [its.part("show"), its.part("said")];
  its.click(show);
  its.wait(1000);
  assert.deepEqual([state(its), show.getAttribute("aria-pressed"), its.slice.getAttribute("aria-disabled"), said.textContent], ["kept", "true", "true", `Balance, ${AMOUNT}`]);
  its.press();
  its.wait(600);
  its.letGo();
  its.wait(600);
  assert.deepEqual([state(its), its.shown()], ["kept", true]);
  its.click(show);
  assert.deepEqual([state(its), show.getAttribute("aria-pressed"), its.slice.hasAttribute("aria-disabled"), said.textContent], ["rest", "false", false, ""]);
  rest(its);
  its.press();
  its.wait(400);
  assert.equal(state(its), "open", "and it can be held again");
});

test("a click no pointer made keeps it open, and after Hide holding works at once again", () => {
  for (const by of ["mouse", " "]) {
    const its = open();
    its.tell(its.slice);
    its.wait(500);
    assert.deepEqual([state(its), its.part("said").textContent], ["kept", `Balance, ${AMOUNT}`]);
    its.click(its.part("show"));
    its.wait(1000);
    its.slice.focus();
    if (by === " ") its.key("keydown", by);
    else its.press();
    its.wait(400);
    assert.equal(state(its), "open", by);
  }
});

test("a key that is held shows it once, with its repeats, and says it once. A pointer says nothing", () => {
  for (const name of ["Enter", " "]) {
    const its = open();
    const heard: string[] = [];
    its.root.addEventListener(SHOW, () => void heard.push("show"));
    its.root.addEventListener(HIDE, () => void heard.push("hide"));
    its.slice.focus();
    its.key("keydown", name);
    for (let i = 0; i < 20; i++) {
      its.wait(40);
      its.key("keydown", name, { repeat: true });
    }
    assert.deepEqual([state(its), its.part("said").textContent, heard], ["open", `Balance, ${AMOUNT}`, ["show"]]);
    its.key("keyup", name);
    assert.deepEqual([state(its), its.part("said").textContent, heard], ["rest", "", ["show", "hide"]]);
    rest(its);
  }
  const its = open();
  its.press();
  its.wait(600);
  assert.equal(its.part("said").textContent, "");
});

test("a function is asked only while somebody looks, each time again, and a late answer shows nothing", async () => {
  const heard = () => new Promise(setImmediate);
  const its = open();
  let asked = 0;
  let answer: (text: string) => void = () => {};
  its.copy.set(() => (asked++, new Promise<string>((resolve) => (answer = resolve))));
  its.wait(2000);
  assert.equal(asked, 0, "nobody holds");
  its.press();
  its.wait(600);
  await heard();
  assert.deepEqual([asked, state(its), its.shown()], [1, "held", false], "it waits, and the blades stay lit");
  answer(AMOUNT);
  await heard();
  its.wait(1500);
  assert.deepEqual([state(its), its.part("figure").textContent], ["open", AMOUNT]);
  its.letGo();
  rest(its);
  its.press();
  its.wait(300);
  await heard();
  its.letGo();
  answer(AMOUNT);
  await heard();
  rest(its);
  assert.equal(asked, 2);

  its.click(its.part("show"));
  await heard();
  assert.deepEqual([state(its), its.shown(), its.part("said").textContent], ["kept", false, ""]);
  answer(AMOUNT);
  await heard();
  its.wait(1500);
  assert.deepEqual([its.part("figure").textContent, its.part("said").textContent], [AMOUNT, `Balance, ${AMOUNT}`]);
  its.click(its.part("show"));
  rest(its);

  its.copy.set(() => Promise.reject(new Error("no answer")));
  its.click(its.part("show"));
  await heard();
  assert.deepEqual([state(its), its.part("said").textContent], ["none", "Nothing to show yet"]);
});

test("without an amount it says so, and opens nothing", () => {
  const its = open({ amount: "" });
  its.press();
  its.wait(400);
  assert.deepEqual([state(its), its.shown()], ["none", false]);
  its.letGo();
  rest(its);
  its.click(its.part("show"));
  assert.deepEqual([state(its), its.part("said").textContent], ["none", "Nothing to show yet"]);
});

test("a press on the card itself lights the button: that is where to hold", () => {
  const its = open();
  its.click(its.part("line"));
  assert.ok(its.slice.querySelector(".xpui-light"));
  its.wait(1000);
  wasNever(its, "pressed on the card");
});

test("less movement: the 250ms stay, then it is open at once and closed at once", () => {
  const its = open();
  its.page.prefersReduced(true);
  its.press();
  its.wait(240);
  wasNever(its, "before the time");
  its.wait(40);
  assert.deepEqual([its.part("figure").textContent, Math.max(...its.blades())], [AMOUNT, 0]);
  its.letGo();
  isNowhere(its, "at once");
});

test("when the piece ends the markup is as it was, and it can be mounted again", () => {
  const its = open();
  const look = (part: Part): unknown => [part.textContent, Object.fromEntries(part.given), Object.fromEntries(part.style.properties), part.kids.map((kid) => (typeof kid === "string" ? kid : look(kid)))];
  its.copy.destroy();
  const before = JSON.stringify(look(its.root));
  const again = mount(asRoot(its.root));
  again.set(AMOUNT);
  its.press();
  its.wait(500);
  assert.ok(its.shown());
  again.destroy();
  its.wait(500);
  assert.equal(JSON.stringify(look(its.root)).replace(/<span class=.xpui-light.*/, ""), before);
  assert.equal([its.view, its.own, its.root, its.slice].reduce((sum, { heard }) => sum + heard.length, 0), 0);
});

test("its demo opens it, closes it, and leaves nothing behind", async () => {
  await checkDemo(demo, () => {
    const its = open();
    return {
      page: its.page,
      // the amount is only asked for once somebody holds, so somebody does as soon as the shown lines have given the way to it
      copy: { ...its.copy, set: (from) => (its.copy.set(from), its.press()) },
      use: () => undefined,
      look: () => [state(its), its.root.textContent.replace(/\d/g, "0"), its.blades()],
    };
  });
});
