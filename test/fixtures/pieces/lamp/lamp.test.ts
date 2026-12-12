import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { showDemo, type Demo, type Scene } from "../../../../src/core/demo.ts";
import { checkDemo } from "../../../support/demo.ts";
import { asRoot, FakeElement, openPage, type FakePage } from "../../../support/page.ts";
import { demo } from "./demo.ts";
import { mount } from "./lamp.ts";

type Lamp = ReturnType<typeof mount>;

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open() {
  const page: FakePage = openPage();
  const root = page.add();
  const button = new FakeElement(root.ownerDocument, { "aria-pressed": "false" }, root);
  root.children["button"] = button;
  return {
    page,
    copy: mount(asRoot(root)),
    button,
    /** A press, and the event of its own that a piece may send after it. */
    use(): void {
      button.dispatchEvent(new Event("click"));
      const turn = new CustomEvent("xpui-lamp-turn", { detail: { isOn: true } });
      root.dispatchEvent(Object.defineProperty(turn, "target", { value: button })); // as when it has come up from there
    },
    look: () => [button.getAttribute("aria-pressed"), Number(root.style.properties.get("--xpui-lamp-level") ?? 0)],
  };
}
async function pass(page: FakePage, ms: number): Promise<void> {
  for (let at = 0; at < ms; at += 20) {
    page.frames(1, 20);
    await new Promise(setImmediate);
  }
}
const check = (wrong: Partial<Demo<Lamp>> = {}): Promise<void> => checkDemo({ ...demo, ...wrong }, open);

test("its demo can be stopped anywhere, and leaves the lamp as it was", () => check());

test("a demo that does not put back what was there is caught", async () => {
  const { answer, play } = demo;
  assert.ok("endings" in answer && typeof play === "function");
  const leavesOn = (lamp: Lamp): void => lamp.set(true);
  const wrong: Record<string, Partial<Demo<Lamp>>> = {
    "rest does nothing": { rest() {} },
    "rest goes to another state": { rest: leavesOn },
    "rest and play agree on another state": { rest: leavesOn, play: async (lamp, { wait }) => (lamp.set(true), wait(900)), answer: { none: "It answers by itself, and needs no word." }, connect: { none: "It needs no work of yours." } },
    "play shows nothing": { play: async (_, { wait }) => wait(400) },
  };
  for (const [what, parts] of Object.entries(wrong)) await assert.rejects(check(parts), assert.AssertionError, what);
});

const shown = String(demo.connect);

test("an element in a look is only named, so a check that fails stays short", async () => {
  const withElement = (): ReturnType<typeof open> => {
    const one = open();
    return { ...one, look: () => [...one.look(), one.button as unknown as string] };
  };
  await checkDemo(demo, withElement);
  await assert.rejects(checkDemo({ ...demo, rest() {} }, withElement), ({ message }: Error) => message.includes("one FakeElement") && message.length < 1000);
});

/** One mistake at a time, put into the lines a developer is shown. */
const MISTAKES: readonly (readonly [what: string, from: string, to: string])[] = [
  ["a second copy of the piece", "const lamp =", 'import { mount } from "./xpui-lamp.js";\nconst lamp ='],
  ["a return outside a function", "const status", "if (!button) return;\nconst status"],
  ["another piece's name", "XPUI.lamp", "XPUI.lapm"],
  ["another piece's class", '".xpui-lamp"', '".xpui-lmap"'],
  ["a part it doesn't have", 'root.querySelector("button")', 'root.querySelector("buton")'],
  ["an event that never comes", '"click"', '"clik"'],
  ["a call the piece doesn't have", "lamp.set(!isOn)", "lamp.sett(!isOn)"],
  ["a call left out", "    lamp.set(!isOn);\n", ""],
  ["the wrong state after a failure", "lamp.set(!isOn)", "lamp.set(isOn)"],
  ["a name that is not there", "status.textContent = isOn", "statsu.textContent = isOn"],
  ["a name only Node has", "await switchLight", "process.exitCode;\n    await switchLight"],
  ["nothing about the failure", '"That did not work."', '"The light is on"'],
  ["a failure nobody catches", shown.slice(shown.indexOf("  try {"), shown.lastIndexOf("});")), "  await switchLight(isOn); // your own work\n  status.textContent = isOn;\n"],
  ["work that gets nothing", "switchLight(isOn)", "switchLight(button.pressed)"],
  ["once", "  }\n});", "  }\n}, { once: true });"],
];

test("every mistake in the lines that connect it is caught", async () => {
  for (const [what, from, to] of MISTAKES) {
    assert.ok(shown.includes(from), `"${what}" finds its place`);
    await assert.rejects(check({ connect: shown.replace(from, to) }), what);
  }
});

test("the ending for bad work is the one that is named, wherever it stands", async () => {
  const { answer } = demo;
  assert.ok("endings" in answer);
  const { "It lights": lights, "It stays dark": staysDark } = answer.endings as Record<string, Scene<Lamp>>;
  const three = { "It lights": lights!, "It lights later": lights!, "It stays dark": staysDark! };
  const on = "click";
  await check({ answer: { on, endings: three, fails: "It stays dark" } });
  await check({ answer: { on, endings: { "It lights": lights!, "It stays dark": staysDark!, "It lights later": lights! }, fails: "It stays dark" } });
  await assert.rejects(check({ answer: { on, endings: three, fails: "It lights later" } }), /after bad work the piece looks as after "It lights later"/);
  await assert.rejects(check({ answer: { on, endings: three, fails: "It stays drak" } }), /there is no such ending: there are It lights, It lights later, It stays dark/);
  await assert.rejects(check({ answer: { on, endings: three, fails: "It stays drak" }, connect: { none: "It needs no work of yours." } }), /there is no such ending/);
  await assert.rejects(check({ answer: { on, endings: three, fails: "It lights" } }), /the first ending is the one for good work/);
  await assert.rejects(check({ answer: { on, endings: three } }), /name the ending for that in answer\.fails/);
});

test("work that can go wrong asks for that ending, and several good ones say why there is none", async () => {
  const { answer } = demo;
  assert.ok("endings" in answer);
  const lights = answer.endings["It lights"]!;
  const two = { on: "click", endings: { "It lights": lights, "It lights later": lights } };
  const connect = shown.replace("  try {\n", "").replace(/ {2}\} catch \{[^]*?\n {2}\}\n/, "");
  assert.doesNotMatch(connect, /try|catch/);
  await assert.rejects(check({ answer: two, connect }), /name the ending for that in answer\.fails/);
  await check({ answer: { ...two, fails: { none: "The light is only ever late, never off." } }, connect });
});

test("after good and after bad work something is said, by the lines or by the piece itself", async () => {
  const without = (words: RegExp): Demo<Lamp> => ({ ...demo, connect: shown.replace(words, "") });
  const silent = without(/ +status\.textContent = .*\n/g);
  await assert.rejects(checkDemo(silent, open), /after good work nothing is said .* `speaks`/);
  await assert.rejects(checkDemo(without(/ +status\.textContent = isOn.*\n/), open), /after good work nothing is said/);
  await assert.rejects(checkDemo(without(/ +status\.textContent = "That.*\n/), open), /after bad work nothing is said/);

  const speaking = (words: (isOn: boolean) => string) => (): ReturnType<typeof open> & { speaks(): string } => {
    const one = open();
    return { ...one, speaks: () => words(one.look()[0] === "true") };
  };
  await checkDemo(silent, speaking((isOn) => (isOn ? "On" : "It stayed dark")));
  await assert.rejects(checkDemo(silent, speaking(() => "")), /nothing is said/);
  await assert.rejects(checkDemo(silent, speaking(() => "Done")), /not told in the same words/);
});

test("a right demo passes: in a piece that settles after it is mounted, and in one that sends its own change", async () => {
  await checkDemo(demo, () => {
    const one = open();
    let settled = false;
    setTimeout(() => (settled = true), 200);
    return { ...one, look: () => [...one.look(), settled] as ReturnType<typeof one.look> };
  });
  await checkDemo(demo, () => {
    const one = open();
    const set = (on: boolean): void => {
      one.copy.set(on);
      one.copy.root.dispatchEvent(new Event("change"));
    };
    return { ...one, copy: { ...one.copy, set } };
  });
});

test("what is inside a Map or a Set is seen", async () => {
  for (const within of [(lit: string | null) => new Map([["lit", lit]]), (lit: string | null) => new Set([lit])]) {
    const opened = () => {
      const one = open();
      return { ...one, look: () => [within(one.button.getAttribute("aria-pressed")), one.look()[1]] };
    };
    await checkDemo(demo, opened);
    await assert.rejects(checkDemo({ ...demo, rest() {} }, () => ({ ...opened(), look: ((look) => () => (look() as unknown[])[0])(opened().look) })), assert.AssertionError);
  }
});

test("what an event says and what the page is told have to be there", async () => {
  const lines = (tell: string): Partial<Demo<Lamp>> => ({
    answer: { none: "The lamp answers by itself." },
    connect: `const lamp = XPUI.lamp.mount(document.querySelector(".xpui-lamp"));\nlamp.root.addEventListener("xpui-lamp-turn", (event) => {\n  ${tell}\n});`,
  });
  await check({ connect: shown.replace("async () => {", "async (event) => {\n  if (event.target !== button) return;") });
  const html = "document.documentElement.setAttribute";
  for (const right of ["show(event.detail.isOn); // your own work", 'if (event.target === lamp.root.querySelector("button"))\n    show(); // your own work', `${html}("data-xpui-ground", event.detail.isOn ? "light" : "dark");`]) await check(lines(right));
  for (const wrong of [
    "show(event.detail.on); // your own work",
    "show(event.detial); // your own work",
    "show(undefined); // your own work",
    `${html}("data-xpui-grond", "light");`,
    `${html}("data-xpui-ground", event.detail.ground);`,
    `${html}("data-xpui-ground", undefined);`,
  ]) await assert.rejects(check(lines(wrong)), assert.AssertionError, wrong);
});

test("what a visitor has set stays: nothing plays there any more, also when it is mounted again", async () => {
  const { page, copy, button, look } = open();
  const show = showDemo(demo, copy);
  copy.root.dispatchEvent(new Event("pointerdown"));
  button.dispatchEvent(new Event("click"));
  await pass(page, 2000);
  const on = look();
  assert.equal(on[0], "true");
  await show.play();
  show.stop();
  await showDemo(demo, copy).play();
  await pass(page, 2000);
  assert.deepEqual(look(), on);
});

test("a touch while it plays gives the piece back at once, and then it stays theirs", async () => {
  const { page, copy, button, look } = open();
  const show = showDemo(demo, copy);
  const scene = show.play();
  await pass(page, 400);
  copy.root.dispatchEvent(new Event("pointerdown"));
  await scene;
  button.dispatchEvent(new Event("click"));
  await pass(page, 2000);
  await show.play();
  show.stop();
  await pass(page, 2000);
  assert.equal(look()[0], "true");
});

test("it plays again and again as long as nobody has used it", async () => {
  const { page, copy, look } = open();
  const show = showDemo(demo, copy);
  for (let turn = 0; turn < 2; turn++) {
    let over = false;
    const scene = show.play().then(() => (over = true));
    await pass(page, 400);
    assert.equal(look()[0], "true");
    for (let i = 0; i < 500 && !over; i++) await pass(page, 20);
    assert.ok(over, "it comes to an end");
    await scene;
    await pass(page, 2000);
    assert.deepEqual(look(), ["false", 0]);
  }
});

test("a wait of nothing is over at once, and is told as all of it", async () => {
  const { page, copy } = open();
  const told: number[] = [];
  const show = showDemo({ ...demo, play: async (_, { wait }) => wait(0, (share) => told.push(share)) }, copy);
  const scene = show.play();
  await pass(page, 40);
  await scene;
  assert.deepEqual(told, [1]);
});
