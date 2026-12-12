import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { ownId, putBack } from "../src/behaviours/attributes.ts";
import { createOpener, type OpenerOptions } from "../src/behaviours/opener.ts";
import { watchMotion } from "../src/core/runtime/motion.ts";
import { springs } from "../src/tokens/motion.ts";
import { asRoot } from "./support/page.ts";
import { fakePage, type Item, type Page } from "./support/panels.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (stands: boolean): string =>
  `<div${stands ? ' data-xpui-at="below"' : ""}><button aria-expanded="${stands}" aria-controls="panel"${stands ? "" : ' popovertarget="panel"'}>Open</button><section id="panel" tabindex="-1"${stands ? "" : ' popover="manual"'}><input></section></div>`;

interface Asked extends Partial<OpenerOptions<string>> {
  readonly stands?: boolean;
  readonly page?: Page;
  /** What happens to the markup before the script comes. */
  readonly early?: (root: Item) => void;
}

/** The smallest piece that opens: a button, a panel with one field, and nothing of its own. */
function open({ stands = false, page = fakePage(), early, ...options }: Asked = {}) {
  const [root] = page.read(markup(stands)) as [Item];
  const [after] = page.read("<button>After</button>") as [Item];
  page.body.append(root, after);
  const [opener, panel, field] = ["button", "section", "input"].map((part) => root.querySelector(part)!) as [Item, Item, Item];
  Object.assign(opener, { box: { left: 400, top: 100, width: 92, height: 44 } });
  Object.assign(panel, { box: { left: 400, top: 147, width: 316, height: 130 } });
  early?.(root);
  const life = new AbortController();
  const { signal } = life;
  const told: string[] = [];
  const it = createOpener<string>(
    { root: asRoot(root), opener: asRoot(opener), panel: asRoot(panel), motion: watchMotion(asRoot(root), signal), signal },
    {
      floating: { side: "below", align: "start" }, coming: springs.turn, going: springs.track,
      placed: (side) => told.push(`at ${side}`), closing: (why) => told.push(`closing ${why}`), ended: () => told.push("ended"), told: (isOpen, why) => told.push(isOpen ? "open" : `closed ${why}`),
      ...options,
    },
  );
  const style = (name: string): string => (root.style as unknown as CSSStyleDeclaration).getPropertyValue(name);
  return { page, root, opener, panel, field, after, it, told, life, style, settle: () => page.frames(200), isShown: () => panel.matches(":popover-open") };
}

test("it opens, says where it stands, closes, and tells each step once and in order", () => {
  const { page, root, opener, panel, field, it, told, style, settle, isShown } = open();
  opener.focus();
  it.open();
  it.open();
  assert.deepEqual([isShown(), it.isOpen, it.isLayer, page.active, opener.getAttribute("aria-expanded")], [true, true, true, field, "true"]);
  settle();
  assert.deepEqual([root.getAttribute("data-xpui-at"), style("--xpui-opener-open"), style("--xpui-opener-left"), style("--xpui-opener-right")], ["below", "1", "0px", "224px"]);
  it.close("chosen");
  it.close("chosen");
  assert.deepEqual([it.isOpen, page.active, opener.getAttribute("aria-expanded"), isShown()], [false, opener, "false", true]);
  settle();
  assert.deepEqual([isShown(), root.getAttribute("data-xpui-at"), style("--xpui-opener-open"), page.waiting()], [false, null, "0", 0]);
  assert.deepEqual(told, ["at below", "open", "closing chosen", "closed chosen", "ended"]);
  it.open({ into: asRoot(panel), atOnce: true });
  assert.deepEqual([page.active, style("--xpui-opener-open")], [panel, "1"]);
});

test("it is gone as soon as nothing of it is left to see", () => {
  const { page, it, settle, isShown } = open();
  it.open();
  settle();
  it.close("call");
  let frames = 0;
  while (isShown() && frames < 200) page.frames(1), frames++;
  assert.ok(frames * 16 < 230, `${frames * 16} ms`);
});

test("it has stopped sinking under the press before it is measured, and a slow first moment does not end it", () => {
  const seen: (string | null)[] = [];
  const { page, opener, it, isShown } = open({ placed: () => seen.push(opener.getAttribute("aria-expanded")) });
  assert.equal(opener.getAttribute("popovertarget"), null, "the browser does not open it as well");
  const { window } = page as unknown as { window: Window };
  const real = window.getComputedStyle;
  Object.assign(window, { getComputedStyle: (of: Element) => ({ ...real(of), getPropertyValue: () => "20000ms" }) }); // as slow as a page can ask
  it.open();
  page.frames(3);
  assert.deepEqual([seen, isShown()], [["true"], true]);
});

test("asked to unfold, one that does not stand opens over the page, with the focus on the panel", () => {
  const { page, panel, it, told } = open();
  it.unfold();
  it.unfold();
  assert.deepEqual([page.active, it.isLayer, told], [panel, true, ["at below", "open"]]);
});

test("the rules of a layer reach it, and what it opens with does not depend on them", () => {
  const { page, opener, it, after, told } = open({ layer: { focus: "opener", outside: false } });
  opener.focus();
  it.open();
  assert.equal(page.active, opener);
  page.click(after);
  assert.ok(it.isOpen);
  page.press("Escape");
  assert.equal(told.at(-1), "closed escape");
});

test("opened by the browser before the script came, it is open like any other; who has gone on is left alone", () => {
  for (const where of ["opener", "nowhere", "elsewhere"]) {
    const page = fakePage();
    const [other] = page.read("<button>Elsewhere</button>") as [Item];
    page.body.append(other);
    const its = open({
      page,
      early(root) {
        root.querySelector("section")!.showPopover();
        if (where !== "nowhere") (where === "opener" ? root.querySelector("button")! : other).focus();
      },
    });
    const isHere = where !== "elsewhere";
    assert.deepEqual([its.it.isOpen, its.isShown(), its.opener.getAttribute("aria-expanded"), page.active], [isHere, isHere, String(isHere), isHere ? its.panel : other], where);
    assert.equal(its.style("--xpui-opener-open"), isHere ? "1" : "0");
    assert.ok(!its.told.includes("open"), "nobody listens yet, and nobody is told");
    page.press("Escape");
    its.settle();
    assert.deepEqual([its.isShown(), page.active], [false, isHere ? its.opener : other]);
  }
});

test("while it folds nothing in it can be reached, and opened again on its way it is whole", () => {
  const { page, opener, field, after, it, settle } = open();
  opener.focus();
  it.open();
  settle();
  page.press("Escape");
  page.frames(3);
  page.press("Tab");
  assert.equal(page.active, after);
  it.open();
  assert.equal(page.active, field);
  settle();
  assert.equal(page.active, field, "the late end takes nothing away");
});

test("one that stands open takes no focus, says nothing, and is gone into by keyboard", () => {
  const { page, it, told, isShown, field, panel, after } = open({ stands: true });
  page.click(after);
  assert.deepEqual([it.isOpen, it.isLayer, isShown(), panel.hasAttribute("popover"), page.active, told], [true, false, false, false, after, []]);
  it.enter();
  assert.deepEqual([it.isLayer, page.active], [true, field]);
});

test("standing, its corners follow from where the two stand on the page", () => {
  const { it, opener, told, style } = open({ stands: true, floating: { side: "above", align: "end" } });
  opener.box.left = 380;
  it.close("call");
  assert.deepEqual([told, style("--xpui-opener-left"), style("--xpui-opener-right")], [["closing call", "at above", "closed call"], "-20px", "244px"]);
});

test("standing, Escape closes it: not one that an input method has, nor one that somebody else has taken", () => {
  const { page, field, opener, panel, it, told } = open({ stands: true });
  field.focus();
  page.press("Escape", { isComposing: true });
  page.press("Escape", { keyCode: 229 });
  const life = new AbortController();
  panel.addEventListener("keydown", ((event: Event) => event.preventDefault()) as never, { signal: life.signal });
  page.press("Escape");
  assert.ok(it.isOpen);
  life.abort();
  assert.ok(page.press("Escape").defaultPrevented, "and nothing around it closes as well");
  assert.deepEqual([page.active, told.at(-1)], [opener, "closed escape"]);
});

test("a standing one folds and unfolds in its place; opened it is over the page, and its room stays until it is back", () => {
  const { page, it, panel, style, settle, after, root } = open({ stands: true });
  after.focus();
  it.close("call");
  settle();
  it.unfold();
  settle();
  assert.deepEqual([it.isLayer, panel.hasAttribute("popover"), page.active, style("--xpui-opener-right")], [false, false, after, "224px"]);
  it.close("call");
  settle();
  it.open();
  assert.deepEqual([panel.matches(":popover-open"), style("height") !== ""], [true, true]);
  it.close("call");
  it.unfold(); // still on its way: back to its place at once
  assert.deepEqual([panel.hasAttribute("popover"), style("height"), it.isOpen, root.getAttribute("data-xpui-at")], [false, "", true, "below"]);
});

test("with an anchor the panel hangs from that, a press on it is not outside, and the button in it has the rest", () => {
  const page = fakePage();
  const [root] = page.read(`<div><p><button>Clear</button><input id="field"></p><section id="panel" popover="manual" tabindex="-1"><button>Row</button></section></div>`) as [Item];
  const [after] = page.read("<button>After</button>") as [Item];
  page.body.append(root, after);
  const [anchor, clear, field, panel] = ["p", "button", "input", "section"].map((part) => root.querySelector(part)!) as [Item, Item, Item, Item];
  anchor.box = { left: 400, top: 100, width: 200, height: 44 };
  field.box = { left: 450, top: 100, width: 150, height: 44 };
  panel.box = { left: 0, top: 0, width: 300, height: 130 };
  const { signal } = new AbortController();
  const parts = { root: asRoot(root), opener: asRoot(field), anchor: asRoot(anchor), panel: asRoot(panel), motion: watchMotion(asRoot(root), signal), signal };
  const told: string[] = [];
  const it = createOpener<string>(parts, { floating: { side: "below", align: "start" }, layer: { focus: "opener" }, coming: springs.turn, going: springs.track, told: (isOpen, why) => told.push(isOpen ? "open" : `closed ${why}`) });
  const reach = () => ["left", "right"].map((side) => (root.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-opener-${side}`));
  field.focus();
  it.open();
  page.frames(200);
  assert.deepEqual([reach(), panel.style["left" as never], field.getAttribute("aria-expanded"), field.getAttribute("aria-controls"), anchor.hasAttribute("aria-expanded")], [["0px", "100px"], "400px", "true", "panel", false]);
  page.click(clear);
  page.click(anchor);
  assert.deepEqual([it.isOpen, told], [true, ["open"]]);
  clear.focus();
  page.press("Escape");
  assert.deepEqual([it.isOpen, page.active, field.getAttribute("aria-expanded")], [false, field, "false"]);
  it.open();
  page.click(after);
  assert.deepEqual([told.at(-1), page.active], ["closed outside", after]);
});

test("a press on the button is left to the piece", () => {
  const { page, opener, it } = open();
  page.click(opener);
  assert.ok(!it.isOpen);
  it.open();
  page.click(opener);
  assert.ok(it.isOpen);
});

// custom properties are inherited, so an inner one would look as open as the one around it
test("one that stands in the panel of another says for itself how far it is open", () => {
  for (const stands of [false, true]) {
    const outer = open({ stands });
    const inner = open({ page: outer.page });
    outer.panel.append(inner.root);
    if (!stands) outer.it.open();
    outer.settle();
    const both = () => [outer, inner].map(({ style, root, opener }) => [style("--xpui-opener-open"), root.getAttribute("data-xpui-at"), opener.getAttribute("aria-expanded")]);
    assert.deepEqual(both(), [["1", "below", "true"], ["0", null, "false"]]);
    inner.it.open();
    outer.settle();
    assert.deepEqual(both(), [["1", "below", "true"], ["1", "below", "true"]]);
    inner.it.close("call");
    outer.settle();
    assert.deepEqual(both(), [["1", "below", "true"], ["0", null, "false"]]);
  }
});

test("when its signal ends, at any moment, the markup is as it was and nothing runs", () => {
  for (const stands of [false, true]) {
    for (const when of ["mounted", "opened", "half open", "open", "folding"]) {
      const page = fakePage();
      open({ page, stands }); // the first of two, so that the second has ids of its own
      const theirs = page.document.listeners.length;
      const { root, opener, panel, it, life, told, style } = open({ page, stands });
      if (when !== "mounted") {
        if (stands) it.close("call"), page.frames(200);
        it.open();
        page.frames({ opened: 0, "half open": 4 }[when] ?? 200);
        if (when === "folding") it.close("call"), page.frames(4);
      }
      const said = told.length;
      life.abort();
      page.frames(3);
      const fresh = page.read(markup(stands))[0]!;
      for (const part of [undefined, "button", "section"]) {
        const [now, then] = [part ? root.querySelector(part)! : root, part ? fresh.querySelector(part)! : fresh];
        assert.deepEqual(Object.fromEntries(now.given), Object.fromEntries(then.given), `${when}: ${part ?? "root"}`);
      }
      for (const name of ["--xpui-opener-open", "--xpui-opener-left", "--xpui-opener-right", "height"]) assert.equal(style(name), "", name);
      it.open();
      it.unfold();
      it.close("call");
      page.press("Escape");
      assert.deepEqual([panel.matches(":popover-open"), told.length, page.waiting(), page.document.listeners.length, root.listeners.length, opener.listeners.length], [false, said, 0, theirs, 0, 0], when);
    }
  }
});

test("each has an id of its own, also one that is put in front of the others and mounted last", () => {
  const { page, panel } = open();
  const [front] = page.read(markup(false)) as [Item];
  page.body.prepend(front);
  const section = front.querySelector("section")!;
  assert.equal(ownId(asRoot(section)), "panel-2");
  assert.equal(panel.id, "panel");
  const { panel: third, opener } = open({ page });
  assert.deepEqual([third.id, opener.getAttribute("aria-controls")], ["panel-3", "panel-3"]);
});

test("attributes are written back as they were, also one that was not there", () => {
  const page = fakePage();
  const [item] = page.read(`<p title="Old"></p>`) as [Item];
  const life = new AbortController();
  putBack(life.signal, [[asRoot(item), "title", "lang"], [null, "id"]]);
  item.setAttribute("title", "New");
  item.setAttribute("lang", "en");
  life.abort();
  assert.deepEqual(Object.fromEntries(item.given), { title: "Old" });
});
