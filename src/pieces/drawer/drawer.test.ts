import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { isInside, readCss } from "../../../scripts/lint/css.ts";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes, html } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, type Item, type Page } from "../dialog/fake-page.ts";
import { demo } from "./demo.ts";
import { mount, SEND, TOGGLE } from "./drawer.ts";
import { mountDrawers } from "./inside.ts";
import { drawerMarkup } from "./markup.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

/** The way out, as the stylesheet says it: "right" is the side of a wide window, "below" a phone. */
const WAYS = { right: [1, 0], left: [-1, 0], below: [0, 1] } as const;

interface Given {
  readonly page?: Page;
  readonly way?: keyof typeof WAYS;
  readonly change?: (markup: string) => string;
  readonly early?: (panel: Item) => void;
}

/** The drawer's own markup between two buttons. It is 380 wide and 380 high, so its way out is 400. */
function open(values: object = {}, { page = fakePage(), way = "right", change = (same) => same, early = () => {} }: Given = {}) {
  const [x, y] = WAYS[way];
  page.computed.set("--xpui-drawer-x", String(x)).set("--xpui-drawer-y", String(y));
  const [root] = page.read(change(markup(values))) as [Item];
  const [before, after] = page.read("<button>Before</button><button>After</button>") as [Item, Item];
  page.body.append(before, root, after);
  const part = (name: string): Item => root.querySelector(`.xpui-drawer__${name}`)!;
  const panel = part("window");
  panel.box = { left: 600, top: 12, width: 380, height: 380 };
  early(panel);
  const copy = mount(asRoot(root));
  const told: string[] = [];
  page.body.addEventListener(TOGGLE, (({ detail, target }: CustomEvent) => target === (root as unknown) && told.push(detail.open ? "open" : detail.reason)) as never);
  const number = (name: string): number => parseFloat((panel.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-drawer-${name}`));
  /** Pulls it by so many px, in steps of 20 that each take `ms`, and lets go after `rest` ms. */
  const pull = (by: number, { on = part("grip"), ms = 40, rest = 0, end = "pointerup" }: { on?: Item; ms?: number; rest?: number; end?: string } = {}): void => {
    let timeStamp = 1000;
    const at = (moved: number): object => ({ clientX: 600 + x * moved, clientY: 100 + y * moved, timeStamp });
    page.pointer("pointerdown", on, at(0));
    const steps = Math.ceil(Math.abs(by) / 20);
    for (let i = 1; i <= steps; i++) {
      timeStamp += ms;
      page.pointer("pointermove", panel, at((by * i) / steps));
    }
    timeStamp += rest;
    if (end) page.pointer(end, panel, { ...at(by), buttons: 0 });
  };
  return {
    page, root, before, after, opener: part("opener"), panel, grip: part("grip"), head: part("head"), close: part("close"), body: part("body"), main: part("main"), copy, told, number, pull, part,
    settle: () => page.frames(200),
    isOver: () => panel.matches(":modal"),
    isSeen: () => panel.checkVisibility(),
    look: () => [panel.checkVisibility(), panel.matches(":modal"), panel.inert, number("out"), root.getAttribute("style")],
  };
}

test("the Export example centers by default and writes each chosen edge once", () => {
  for (const edge of [undefined, "center", "start", "end", "bottom"]) {
    const html = markup(edge ? { edge } : {});
    assert.deepEqual(html.match(/data-xpui-edge="[^"]+"/g), [`data-xpui-edge="${edge ?? "center"}"`]);
  }
});

test("a centered panel follows the full drag and resumes its short entrance after release", () => {
  const { page, panel, opener, settle, pull, number } = open({}, { way: "below" });
  page.computed.set("--xpui-drawer-lift", "24px");
  page.click(opener);
  settle();
  pull(80, { rest: 500 });
  assert.equal(number("out"), 0.2);
  assert.ok(panel.hasAttribute("data-xpui-pulled"));
  settle();
  assert.equal(number("out"), 0);
  assert.ok(!panel.hasAttribute("data-xpui-pulled"));
});

test("a press on its button opens it over the page; its name, the focus in the first field, and Tab stays inside", () => {
  const { page, root, opener, panel, isOver, copy, number, settle, close, told, after } = open();
  assert.deepEqual([copy.isOpen, number("out"), opener.getAttribute("aria-haspopup")], [false, 1, "dialog"]);
  page.click(opener);
  assert.deepEqual([isOver(), copy.isOpen, told, number("out")], [true, true, ["open"], 1]);
  assert.equal(page.document.getElementById(panel.getAttribute("aria-labelledby")!)!.textContent, "Export");
  assert.equal(panel.localName, "dialog");
  const first = root.querySelector("input")!;
  assert.ok(page.active === first && first.checked, "what is chosen, as the arrow keys would go on from there");
  assert.ok(!first.hasAttribute("autofocus"), "nothing is left in the markup");
  settle();
  assert.equal(number("out"), 0);
  root.querySelectorAll("label")[2]!.click();
  page.press("Escape");
  page.click(opener);
  assert.equal(page.active!.value, "svg");
  assert.ok(page.stops().every((stop) => panel.contains(stop)));
  assert.equal(page.stops()[0], close, "Close is the first in order");
  assert.ok(!page.stops().includes(after));
});

test("the focus starts where the page wants it, and on Close where there is no field", () => {
  const wanted = open({}, { change: (text) => text.replace('value="png"', 'value="png" autofocus=""') });
  wanted.page.click(wanted.opener);
  assert.equal(wanted.page.active!.value, "png");
  const text = open({ holds: "help" });
  text.page.click(text.opener);
  assert.equal(text.page.active, text.close);
});

test("every way to close it: told once, the focus back at once, the page live, and gone in the end", () => {
  const ways: Record<string, (one: ReturnType<typeof open>) => void> = {
    close: ({ page, close }) => page.click(close),
    escape: ({ page }) => void page.press("Escape"),
    call: ({ copy }) => copy.close(),
    send: ({ page, main }) => page.click(main),
    pull: ({ pull }) => pull(200),
  };
  for (const [reason, use] of Object.entries(ways)) {
    const one = open();
    const { page, opener, panel, after, told, isOver, isSeen, settle, number } = one;
    page.click(opener);
    settle();
    use(one);
    assert.deepEqual([told, isOver(), isSeen(), panel.inert], [["open", reason], false, true, true], reason);
    assert.equal(page.active, opener, reason);
    page.press("Tab");
    assert.equal(page.active, after, "and goes on in the page, not into what is leaving");
    settle();
    assert.deepEqual([isSeen(), panel.inert, panel.hasAttribute("popover"), number("out"), page.waiting()], [false, false, false, 1, 0], reason);
    page.click(opener);
    assert.ok(isOver(), "and opens again");
  }
});

test("a press on the page beside it closes it, unless what is typed would be lost", (t) => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  for (const outside of [true, false]) {
    const { page, opener, panel, copy, settle } = open({ outside });
    page.click(opener);
    settle();
    page.pointer("pointerdown", panel, { clientX: 100, clientY: 300 });
    assert.ok(copy.isOpen, "the second press of a double click on its button");
    now += 600;
    page.pointer("pointerdown", panel, { clientX: 100, clientY: 300 });
    assert.equal(copy.isOpen, !outside);
    const inside = open({ outside });
    inside.page.click(inside.opener);
    inside.page.pointer("pointerdown", inside.body, { clientX: 700, clientY: 300 });
    assert.ok(inside.copy.isOpen);
  }
});

test("Escape that an input method has is not for it, and one in a second layer closes only that", () => {
  const { page, opener, copy } = open();
  page.click(opener);
  for (const typing of [{ isComposing: true }, { keyCode: 229 }]) assert.ok(!page.press("Escape", typing).defaultPrevented && copy.isOpen);
  page.press("Escape");
  assert.ok(!copy.isOpen);
});

test("opened, closed and opened again at once: it turns round where it is", () => {
  const { page, opener, number, settle, isOver } = open();
  page.click(opener);
  page.frames(5);
  const turned = number("out");
  page.press("Escape");
  page.frames(1);
  assert.ok(number("out") < turned, "it has a weight: it goes on a little before it comes back");
  page.frames(12);
  const caught = number("out");
  assert.ok(caught > 0 && caught < 1);
  page.click(opener);
  assert.equal(number("out"), caught);
  assert.ok(isOver());
  settle();
  assert.equal(number("out"), 0);
});

test("it follows the hand to the pixel, from each edge, and says when letting go would close it", () => {
  for (const way of ["right", "left", "below"] as const) {
    for (const on of ["grip", "head"]) {
      const { page, opener, panel, part, pull, number, settle, copy } = open({}, { way });
      page.click(opener);
      settle();
      pull(100, { on: part(on), end: "" });
      assert.equal(number("out"), 0.25, `${way}, ${on}`);
      assert.deepEqual([panel.hasAttribute("data-xpui-held"), panel.hasAttribute("data-xpui-will"), panel.captured], [true, false, 1]);
      page.pointer("pointermove", panel, { clientX: 600 + 140 * WAYS[way][0], clientY: 100 + 140 * WAYS[way][1], timeStamp: 3000 });
      assert.deepEqual([number("out"), panel.hasAttribute("data-xpui-will")], [0.35, true]);
      page.pointer("pointerup", panel, { clientX: 0, clientY: 0, timeStamp: 3200 });
      assert.deepEqual([copy.isOpen, panel.hasAttribute("data-xpui-held"), panel.hasAttribute("data-xpui-will")], [false, false, false]);
    }
  }
});

test("let go: far enough or fast enough closes it, and anything else brings it back", () => {
  const ends: [string, number, object, boolean][] = [
    ["a third of the way, slowly", 132, { ms: 200 }, true],
    ["past a third", 144, { ms: 200 }, false],
    ["a flick from near the edge", 40, { ms: 8 }, false],
    ["a flick that stopped before it was let go", 40, { ms: 8, rest: 200 }, true],
    ["a flick of next to nothing", 10, { ms: 4 }, true],
    ["the browser takes the finger away", 300, { end: "pointercancel" }, true],
    ["the wrong way, fast", -200, { ms: 8 }, true],
  ];
  for (const [what, by, how, stays] of ends) {
    const { page, opener, pull, copy, settle, number, told } = open();
    page.click(opener);
    settle();
    pull(by, how);
    assert.equal(copy.isOpen, stays, what);
    settle();
    assert.equal(number("out"), stays ? 0 : 1, what);
    assert.deepEqual(told.slice(1), stays ? [] : ["pull"], what);
  }
});

test("pulled far and back again before it is let go, it stays", () => {
  const { page, opener, grip, panel, copy, settle } = open();
  page.click(opener);
  settle();
  const at = (moved: number, timeStamp: number): object => ({ clientX: 600 + moved, clientY: 100, timeStamp });
  page.pointer("pointerdown", grip, at(0, 0));
  for (const [moved, time] of [[300, 200], [280, 220], [250, 240], [220, 260]] as const) page.pointer("pointermove", panel, at(moved, time));
  page.pointer("pointerup", panel, at(220, 262));
  assert.ok(copy.isOpen);
});

test("the wrong way it gives by a twentieth at most, and never beyond its way out", () => {
  const { page, opener, pull, number, settle } = open();
  page.click(opener);
  settle();
  pull(-2000, { end: "" });
  assert.ok(number("out") < -0.04 && number("out") >= -0.05);
  const far = open();
  far.page.click(far.opener);
  far.pull(5000, { end: "" });
  assert.equal(far.number("out"), 1);
});

test("it leaves at the speed of the hand, and is caught on its way in", () => {
  const way = (ms: number): number => {
    const { page, opener, pull, number, settle } = open();
    page.click(opener);
    settle();
    pull(200, { ms });
    const from = number("out");
    page.frames(2);
    return number("out") - from;
  };
  assert.ok(way(8) > way(200) * 1.5);
  const { page, opener, number, grip, panel } = open();
  page.click(opener);
  page.frames(4);
  const caught = number("out");
  page.pointer("pointerdown", grip, { clientX: 700, clientY: 100, timeStamp: 1 });
  page.frames(20);
  assert.equal(number("out"), caught, "held, it stands still");
  page.pointer("pointermove", panel, { clientX: 704, clientY: 100, timeStamp: 50 });
  assert.ok(Math.abs(number("out") - caught - 0.01) < 1e-9);
});

test("a tap on the line closes it, and one on the head does not", () => {
  for (const [on, stays] of [["grip", false], ["head", true]] as const) {
    const { page, opener, part, copy, settle } = open();
    page.click(opener);
    settle();
    page.click(part(on));
    assert.equal(copy.isOpen, stays);
  }
});

test("what can be pressed, and what scrolls, is never taken for a pull; nor is the other button of a mouse", () => {
  const { page, opener, close, body, grip, panel, settle } = open();
  page.click(opener);
  settle();
  for (const [on, more] of [[close, {}], [body, {}], [body.querySelector("label")!, {}], [grip, { button: 2 }], [grip, { isPrimary: false }]] as const) {
    page.pointer("pointerdown", on, more);
    assert.equal(panel.captured, undefined);
  }
});

test("where the page is zoomed it stays under the hand", () => {
  const { page, opener, panel, pull, number, settle } = open();
  page.click(opener);
  settle();
  panel.getBoundingClientRect = () => ({ left: 600, top: 12, width: 570, height: 570, right: 1170, bottom: 582 });
  pull(150, { end: "" });
  assert.equal(number("out"), 0.25);
});

test("its main button says so with the form, and can keep it open while it works", () => {
  const { page, opener, root, main, copy, settle, isSeen } = open();
  let form: unknown;
  let keeps = true;
  page.body.addEventListener(SEND, ((event: CustomEvent) => {
    form = event.detail.form;
    if (keeps) event.preventDefault();
  }) as never);
  page.click(opener);
  page.click(main);
  assert.ok(form === root.querySelector("form") && copy.isOpen);
  copy.button!.setWorking(true);
  mock.timers.tick(500);
  assert.equal(main.getAttribute("aria-busy"), "true");
  keeps = false;
  copy.close();
  settle();
  assert.ok(!isSeen());
  assert.notEqual(main.getAttribute("aria-busy"), "true", "the next time it starts fresh");
  assert.equal(open({ holds: "help" }).copy.button, undefined);
});

test("with less movement it is there at once and gone at once, also when that is asked on the way", () => {
  const { page, opener, number, isSeen, copy, pull } = open();
  page.prefersReduced(true);
  page.click(opener);
  assert.deepEqual([number("out"), page.waiting()], [0, 0]);
  pull(100);
  assert.deepEqual([number("out"), copy.isOpen], [0, true]);
  page.press("Escape");
  assert.deepEqual([isSeen(), page.waiting()], [false, 0]);
  const other = open();
  other.page.click(other.opener);
  other.page.frames(3);
  other.page.prefersReduced(true);
  assert.equal(other.number("out"), 0);
});

test("a page that halves its times gets it twice as fast", () => {
  const way = (time: string): number => {
    const { page, opener, number } = open();
    page.computed.set("--xpui-time-micro", time);
    page.click(opener);
    page.frames(4);
    return number("out");
  };
  assert.ok(way(".1s") < way("200ms") * 0.8);
});

test("standing open in its place: no focus taken, the page is live; closed, its room stays and its button opens it over the page", () => {
  const { page, root, opener, panel, copy, close, number, isOver, isSeen, settle, after, told } = open({ stands: true });
  assert.deepEqual([copy.isOpen, isOver(), number("out"), page.active], [true, false, 0, undefined]);
  assert.ok(page.stops().includes(after) && page.stops().includes(close));
  close.focus();
  page.click(close);
  assert.deepEqual([told, panel.inert, page.active, (root.style as unknown as CSSStyleDeclaration).height], [["close"], true, opener, "40px"]);
  settle();
  assert.ok(!isSeen());
  page.click(opener);
  assert.ok(isOver());
  page.press("Escape");
  settle();
  opener.focus();
  copy.open();
  settle();
  assert.deepEqual([isOver(), isSeen(), number("out"), page.active, (root.style as unknown as CSSStyleDeclaration).height], [false, true, 0, opener, ""], "from a script it comes back into its place");
  close.focus();
  page.press("Escape");
  assert.ok(!copy.isOpen);
});

test("opened or closed by the browser before the script was there", () => {
  for (const native of [(panel: Item) => panel.showModal(), (panel: Item) => panel.setAttribute("open", "")]) {
    const { page, isOver, copy, number, settle, isSeen } = open({}, { early: native });
    assert.deepEqual([isOver(), copy.isOpen, number("out")], [true, true, 0]);
    page.press("Escape");
    settle();
    assert.ok(!isSeen());
  }
  const { page, opener, copy, number, isOver } = open({ stands: true }, { early: (panel) => panel.close() });
  assert.deepEqual([copy.isOpen, number("out")], [false, 1]);
  page.click(opener);
  assert.ok(isOver());
});

test("closed by the page with the browser's own close(), it knows", async () => {
  const { page, opener, panel, copy, told, settle, isSeen } = open();
  page.click(opener);
  settle();
  panel.close();
  await Promise.resolve();
  settle();
  assert.deepEqual([copy.isOpen, told, isSeen()], [false, ["open", "call"], false]);
});

test("asked to open while it or what holds it is hidden, it stays shut: a modal nobody sees would lock the page", async () => {
  const hides: [string, (parts: { root: Item; panel: Item }) => void][] = [
    ["its root", ({ root }) => root.setAttribute("hidden", "")],
    ["its window", ({ panel }) => panel.setAttribute("hidden", "")],
  ];
  for (const outside of [true, false]) {
    for (const [what, hide] of hides) {
      for (const how of ["the page calls showModal()", "a script calls open()", "its button is pressed"]) {
        const { page, root, panel, opener, copy, told, settle, isOver, number } = open({ outside });
        const html = page.document.querySelector("html")!;
        hide({ root, panel });
        if (how.startsWith("the page")) panel.showModal();
        else if (how.startsWith("a script")) copy.open();
        else page.click(opener);
        await Promise.resolve();
        settle();
        const why = `${what} is hidden and ${how}, outside ${outside}`;
        assert.deepEqual([copy.isOpen, isOver(), panel.open, page.modals.length, html.getAttribute("data-xpui-behind"), told, number("out")], [false, false, false, 0, null, [], 1], why);
        root.removeAttribute("hidden");
        panel.removeAttribute("hidden");
        copy.open();
        settle();
        assert.deepEqual([copy.isOpen, isOver(), number("out")], [true, true, 0], `${why}, and it opens as soon as it can be seen`);
      }
    }
  }
});

test("moved in the page while it is open, it is no longer modal: it closes as a script would, and lets go of everything", async () => {
  const moves: [string, (parts: { page: Page; root: Item; panel: Item }) => void][] = [
    ["its root", ({ page, root }) => page.body.append(root)],
    ["its window", ({ page, panel }) => page.body.append(panel)],
    ["what holds it", ({ page, root }) => { const [wrap] = page.read("<div></div>") as [Item]; page.body.append(wrap); wrap.append(root); }],
  ];
  for (const outside of [true, false]) {
    for (const [what, move] of moves) {
      const { page, root, panel, opener, copy, told, settle, isOver } = open({ outside });
      const html = page.document.querySelector("html")!;
      const kept = page.watching.size; // what it watches all the time, closed
      page.click(opener);
      settle();
      assert.ok(isOver());
      move({ page, root, panel });
      await Promise.resolve();
      await Promise.resolve();
      const why = `${what} is moved, outside ${outside}`;
      assert.deepEqual([copy.isOpen, isOver(), page.modals.length, html.getAttribute("data-xpui-behind"), told], [false, false, 0, null, ["open", "call"]], why);
      settle();
      assert.deepEqual([page.waiting(), page.watching.size], [0, kept], `${why}, and nothing keeps running`);
      page.body.append(root); // wherever it stands now, it can be opened again
      copy.open();
      assert.deepEqual([copy.isOpen, isOver()], [true, true]);
    }
  }
});

test("moved inside a shadow tree while it is open, it is heard there, and closes like any other move", async () => {
  for (const outside of [true, false]) {
    const { page, root, opener, copy, settle, isOver } = open({ outside });
    const told: string[] = []; // on the root itself: taken out of the page, nothing reaches the body
    root.addEventListener(TOGGLE, (({ detail }: CustomEvent) => told.push(detail.open ? "open" : detail.reason)) as never);
    const shadow = Object.assign((page.read("<div></div>") as [Item])[0], { host: page.body });
    (root as { getRootNode: () => unknown }).getRootNode = () => shadow;
    const kept = page.watching.size; // what it watches all the time, closed
    page.click(opener);
    settle();
    assert.ok(isOver());
    page.document.observers.clear(); // a move in a shadow tree never reaches the document
    root.remove();
    for (const hear of [...shadow.observers]) hear("#taken-out", root);
    await Promise.resolve();
    assert.deepEqual([copy.isOpen, isOver(), page.modals.length, told], [false, false, 0, ["open", "call"]], `outside ${outside}`);
    settle();
    assert.deepEqual([page.waiting(), page.watching.size, shadow.observers.size], [0, kept, 0], `outside ${outside}`);
  }
});

test("long contents take the keyboard, short ones don't", () => {
  const { page, opener, body } = open({ holds: "help" });
  Object.defineProperty(body, "scrollHeight", { get: () => 900 });
  page.click(opener);
  assert.deepEqual([body.tabIndex, body.getAttribute("role"), page.document.getElementById(body.getAttribute("aria-labelledby")!)!.textContent], [0, "group", "Handing over a project"]);
  const short = open();
  short.page.click(short.opener);
  assert.deepEqual([short.body.hasAttribute("tabindex"), short.body.hasAttribute("role")], [false, false]);
});

test("over a phone's keyboard it stands on top of that", () => {
  const { page, opener, number, settle } = open({}, { way: "below" });
  const seen = (page.window as unknown as Window).visualViewport!;
  page.click(opener);
  assert.ok(Number.isNaN(number("room")));
  Object.assign(seen, { height: 400, offsetTop: 30 });
  seen.dispatchEvent(new Event("resize"));
  assert.deepEqual([number("above"), number("room")], [30, 400]);
  Object.assign(seen, { height: 800, offsetTop: 0 });
  seen.dispatchEvent(new Event("resize"));
  assert.ok(Number.isNaN(number("room")));
  page.press("Escape");
  settle();
  Object.assign(seen, { height: 400 });
  seen.dispatchEvent(new Event("resize"));
  assert.ok(Number.isNaN(number("room")), "closed, nobody listens");
});

test("copies on one page keep ids of their own, also one put in front and mounted later", () => {
  const page = fakePage();
  const first = open({}, { page });
  const second = open({ holds: "help" }, { page });
  first.before.after(second.root);
  for (const { root, panel } of [first, second]) {
    const title = root.querySelector(".xpui-drawer__title")!;
    assert.equal(panel.getAttribute("aria-labelledby"), title.id);
    assert.equal(page.document.querySelectorAll(`[id="${title.id}"]`).length, 1);
    assert.equal(page.document.querySelectorAll(`[id="${panel.id}"]`).length, 1);
  }
});

test("the markup works with the browser's own means, and says only what can be seen", () => {
  open({}, {
    early: (panel) => {
      const opener = panel.parentNode!.querySelector(".xpui-drawer__opener")!;
      assert.deepEqual([opener.getAttribute("command"), opener.getAttribute("commandfor")], ["show-modal", panel.id]);
      const close = panel.querySelector(".xpui-drawer__close")!;
      assert.deepEqual([close.getAttribute("command"), close.getAttribute("commandfor"), close.textContent.trim()], ["close", panel.id, "Close"]);
      assert.deepEqual([panel.querySelector("form")!.getAttribute("method"), panel.querySelector(".xpui-drawer__main")!.getAttribute("type")], ["dialog", "submit"]);
      assert.equal(panel.querySelector(".xpui-drawer__grip")!.getAttribute("aria-hidden"), "true");
      assert.equal(panel.getAttribute("aria-labelledby"), panel.querySelector(".xpui-drawer__title")!.id);
    },
  });
  const { opener, close } = open();
  assert.deepEqual([opener.hasAttribute("command"), close.hasAttribute("command")], [false, false], "with the script only one of them opens and closes it");
  const text = drawerMarkup({ title: "Filters", body: html`<p>One</p>`, close: "Done", edge: "bottom", outside: false, stands: true, id: "filters", className: "xpui-x__filters" }).toString();
  for (const said of ['class="xpui-drawer xpui-x__filters"', 'data-xpui-edge="bottom"', 'data-xpui-outside="false"', 'data-xpui-stands="true"', 'id="filters"', ' open=""', ">Done<"]) assert.ok(text.includes(said), said);
  assert.ok(!/ data-xpui=|__opener|__main|__foot/.test(text));
});

test("inside another piece it is mounted by that piece, with what stands in it, and ends with it", () => {
  const page = fakePage();
  const [around] = page.read(`<div>${markup({}).replace(' data-xpui="drawer"', "")}</div>`) as [Item];
  page.body.append(around);
  const life = new AbortController();
  mountDrawers(asRoot(around), life.signal);
  assert.ok(around.querySelector(".xpui-segmented-switch__plate"), "its switches work");
  page.click(around.querySelector(".xpui-drawer__opener")!);
  assert.equal(page.modals.length, 1);
  life.abort();
  assert.deepEqual([page.modals.length, around.querySelector(".xpui-segmented-switch__plate")], [0, null]);
  page.click(around.querySelector(".xpui-drawer__opener")!);
  assert.equal(page.modals.length, 0);
});

test("destroy, also while it is open, held or on its way, puts the markup back and leaves nothing running", () => {
  for (const values of [{}, { stands: true }, { holds: "help", edge: "start" }]) {
    for (const use of ["none", "opening", "open", "held", "closing"]) {
      const { page, root, opener, copy, settle, pull } = open(values, { early: (panel) => Object.defineProperty(panel.querySelector(".xpui-drawer__body"), "scrollHeight", { get: () => 900 }) });
      if (use !== "none" && !copy.isOpen) page.click(opener);
      if (use === "opening") page.frames(3);
      if (use === "open" || use === "held") settle();
      if (use === "held") pull(100, { end: "" }), page.frames(3);
      if (use === "closing") page.press("Escape"), copy.close(), page.frames(3);
      copy.destroy();
      mock.timers.tick(1000);
      page.frames(2);
      const all = (of: Item): object[] => [of, ...of.inside()].map((at) => [at.localName, at.className, Object.fromEntries([...at.given].filter(([name]) => name !== "class").sort())]);
      assert.deepEqual(all(root), all(page.read(markup(values))[0]!), `${JSON.stringify(values)}, ${use}`);
      const inline = [root, ...root.inside()].flatMap((at) => [...(at.style as unknown as { properties: Map<string, string> }).properties.keys()]);
      assert.deepEqual([inline, page.waiting(), page.watching.size, page.modals.length], [[], 0, 0, 0]);
      assert.deepEqual([root, ...root.inside()].flatMap((at) => at.listeners.map(({ type }) => type)), []);
      copy.open();
      assert.ok(!copy.isOpen);
    }
  }
});

const sheet = readCss(readFileSync(new URL("drawer.css", import.meta.url), "utf8")).declarations;
/** What the stylesheet says for exactly this selector, or inside this at-rule. */
const styled = (selector: string, property: string, within?: RegExp): string | undefined =>
  sheet.findLast((one) => one.property === property && one.rule.prelude.replace(/\s+/g, " ") === selector && (within ? isInside(one.rule, within) : !isInside(one.rule, /./)))?.value;

test("what went wrong stands in it over its main button and is read out, until it is tried again", () => {
  const { page, root, opener, panel, main, part, copy } = open();
  root.addEventListener(SEND, ((event: Event) => event.preventDefault()) as never);
  page.click(opener);
  page.click(main);
  copy.fail("That did not work. Nothing has changed.");
  assert.deepEqual([panel.hasAttribute("data-xpui-wrong"), part("said").textContent, part("wrong").textContent], [true, "That did not work. Nothing has changed.", "That did not work. Nothing has changed."]);
  page.click(main);
  assert.deepEqual([panel.hasAttribute("data-xpui-wrong"), part("said").textContent], [false, ""]);
});

test("open from the start and without a button of its own, it closes and the focus goes to a sensible place in the page", () => {
  const page = fakePage();
  const [main] = page.read("<main><h1>Projects</h1><p>Website relaunch</p><section></section></main>") as [Item];
  page.body.append(main);
  const { root, opener, close, copy, settle } = open({ stands: true }, { page });
  root.remove();
  opener.remove();
  main.querySelector("section")!.append(root);
  page.click(close);
  settle();
  assert.deepEqual([copy.isOpen, page.active], [false, main.querySelector("h1")]);
  page.active!.blur();
  assert.ok(!main.querySelector("h1")!.hasAttribute("tabindex"), "and nothing is left on it");
});

test("opened later by the browser's own means, it is taken over and properly open", async () => {
  const { page, panel, copy, number, isOver } = open();
  panel.showModal();
  await Promise.resolve();
  assert.deepEqual([isOver(), copy.isOpen, number("out")], [true, true, 0]);
  page.press("Escape");
  assert.ok(!copy.isOpen);
});

test("a second one that opens over it leaves it open, with what was chosen", () => {
  const page = fakePage();
  const first = open({}, { page });
  const second = open({}, { page });
  page.click(first.opener);
  second.copy.open();
  assert.ok(first.copy.isOpen && second.copy.isOpen);
  page.press("Escape");
  assert.deepEqual([first.copy.isOpen, second.copy.isOpen, first.panel.contains(page.active!)], [true, false, true]);
});

test("what the stylesheet promises: from below in a narrow window, its edge in a wide one, mirrored, held without scrolling", () => {
  const at = (selector: string, within?: RegExp): (string | undefined)[] => ["x", "y"].map((axis) => styled(selector, `--xpui-drawer-${axis}`, within));
  const wide = /min-width: 640px/;
  assert.deepEqual(at(".xpui-drawer__window"), ["0", "1"]);
  const side = '.xpui-drawer:not([data-xpui-edge="bottom"]):not([data-xpui-edge="center"]) .xpui-drawer__window';
  const start = '.xpui-drawer[data-xpui-edge="start"] .xpui-drawer__window';
  const center = '.xpui-drawer[data-xpui-edge="center"] .xpui-drawer__window';
  assert.equal(styled(center, "margin"), "auto");
  assert.equal(styled(center, "inset"), "var(--xpui-drawer-above) 0 calc(100% - var(--xpui-drawer-above) - var(--xpui-drawer-room))");
  assert.deepEqual(at(side, wide), ["1", "0"]);
  assert.deepEqual([at(`${side}:dir(rtl)`, wide)[0], at(start, wide)[0], at(`${start}:dir(rtl)`, wide)[0]], ["-1", "-1", "1"]);
  assert.deepEqual([styled(side, "inset-inline", wide), styled(start, "inset-inline", wide)], ["auto 12px", "12px auto"]);
  assert.equal(styled(side, "width", wide), "min(var(--xpui-drawer-width), 100% - 56px)");
  assert.deepEqual([styled(".xpui-drawer__grip", "touch-action"), styled(".xpui-drawer__head", "touch-action"), styled(".xpui-drawer__body", "touch-action")], ["none", "none", undefined]);
  assert.deepEqual([styled(".xpui-drawer__body", "overflow"), styled(".xpui-drawer__body", "overscroll-behavior")], ["auto", "contain"]);
  assert.equal(styled(".xpui-drawer__window", "background"), "var(--xpui-surface)", "one surface under everything");
  assert.equal(styled(".xpui-drawer__form", "padding"), "calc(var(--xpui-drawer-in) - var(--xpui-panel-edge))", "the same room on every side");
  assert.equal(styled(".xpui-drawer__window[data-xpui-held][data-xpui-will] .xpui-drawer__grip", "--xpui-drawer-mark"), "var(--xpui-accent)");
  assert.equal(styled(":root[data-xpui-behind]", "overflow"), "hidden");
  assert.equal(styled(':root[data-xpui-behind="gutter"]', "scrollbar-gutter"), "stable");
  assert.equal(styled(".xpui-drawer__window::backdrop", "background"), "color-mix(in srgb, var(--xpui-ground) 80%, transparent)");
  assert.equal(styled(".xpui-drawer[hidden]", "display"), "none");
});

test("what the demo asks for are fields of the drawer, whose names come from their labels", () => {
  const asked = [...readFileSync(new URL("./demo.ts", import.meta.url), "utf8").matchAll(/chosen\("([^"]+)"\)(?: === "([^"]+)")?/g)];
  assert.equal(asked.length, 4);
  const inputs = [...markup({}).matchAll(/<input[^>]*>/g)].map(([tag]) => tag);
  for (const [, name, value] of asked) {
    assert.ok(inputs.some((tag) => tag.includes(`name="${name}"`) && (value === undefined || tag.includes(`value="${value}"`))), `${name}: ${value ?? "any"}`);
  }
});

test("the demo shows nothing by itself, and its lines work", async () => {
  await checkDemo(demo, () => {
    const { page, copy, look, opener, main, part } = open();
    return {
      page, copy, look,
      speaks: () => part("said").textContent,
      use: () => {
        page.click(opener);
        page.click(main);
      },
    };
  });
});
