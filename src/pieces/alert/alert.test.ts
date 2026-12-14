import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item, type Page } from "../../../test/support/panels.ts";
import { attributes } from "../../core/index.ts";
import { normalizeValues } from "../../core/normalize.ts";
import { rootAttributes } from "../../core/root.ts";
import { events, mount } from "./alert.ts";
import { roomBelow } from "./around.ts";
import { demo, demoFor } from "./demo.ts";
import { mountAlerts } from "./inside.ts";
import { alertMarkup } from "./markup.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const markup = (values: object): string => {
  const all = normalizeValues(piece, values as never);
  return piece.markup(attributes(rootAttributes(piece, all)), all as never).toString();
};

function open(values: object = {}, { page = fakePage(), hidden = false, below = false }: { page?: Page; hidden?: boolean; below?: boolean } = {}) {
  const [root] = page.read(markup(values)) as [Item];
  const [before] = page.read("<button>Before</button>") as [Item];
  page.body.append(before, root);
  root.toggleAttribute("hidden", hidden);
  root.box.height = 72;
  const part = (name: string): Item | null => root.querySelector(`.xpui-alert__${name}`);
  const answer = part("answer");
  if (answer) answer.box.top = below ? 60 : 0;
  const copy = mount(asRoot(root));
  const told: string[] = [];
  for (const type of Object.values(events)) root.addEventListener(type, (() => told.push(type)) as never);
  const act = part("act")!;
  return {
    page, root, before, copy, told, part, act,
    says: (): string => [part("title")!.textContent, part("text")?.textContent].filter(Boolean).join(" / "),
    state: () => root.getAttribute("data-xpui-state"),
    pass(ms: number, look?: () => void) {
      for (let at = 0; at < ms; at += 20) {
        mock.timers.tick(20);
        page.frames(1, 20);
        look?.();
      }
    },
    region: (): string[] => [...page.document.inside()].find((at) => at.hasAttribute("data-xpui-region"))?.nodes.map((line) => (line as Item).textContent) ?? [],
    tall: () => (root.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-alert-tall"),
    look: () => [part("title")!.textContent, part("text")?.textContent, ...["data-xpui-state", "data-xpui-run", "data-xpui-cover", "data-xpui-settled", "hidden"].map((name) => root.getAttribute(name)), part("mark")!.getAttribute("data-xpui-form")],
  };
}
const WORDS = { title: "Exporting", text: "14 pages in all." };
const DONE = { title: "Export finished", text: "All 14 pages are ready." };

test("a press tells the page, and by itself changes nothing", () => {
  const { page, act, told, says, state, pass } = open();
  page.click(act);
  pass(500);
  assert.deepEqual([told, says(), state()], [["xpui-alert-act"], "Export stopped / 9 of 14 pages are ready.", null]);
});

test("at work it grows over the whole alert, its own words change once it has covered them, and no press counts", () => {
  const { copy, act, page, told, says, root, pass, part, region } = open();
  act.focus();
  const run = copy.start(WORDS);
  pass(80);
  assert.deepEqual([says(), root.getAttribute("data-xpui-run")], ["Export stopped / 9 of 14 pages are ready.", "opens"]);
  page.press("Enter");
  pass(900);
  assert.deepEqual([says(), root.getAttribute("data-xpui-run")], ["Exporting / 14 pages in all.", "on"]);
  assert.ok(page.active === root, "the focus waits on the alert");
  for (const ready of [10, 11, 12]) {
    run.step({ ready });
    pass(400);
  }
  assert.equal((part("panel")!.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-alert-at"), String(11 / 13));
  assert.deepEqual([told, region()], [[], []], "no step is read");
});

test("failed, the mark goes back, the words and the focus are there again, and it is read once", () => {
  const { copy, act, pass, region, told, page, state, root, says } = open();
  act.focus();
  const run = copy.start(WORDS);
  pass(900);
  run.step({ ready: 11 });
  run.fail({ title: "Export stopped", text: "11 of 14 pages are ready." });
  pass(1200);
  assert.deepEqual([says(), state(), root.getAttribute("data-xpui-run")], ["Export stopped / 11 of 14 pages are ready.", null, null]);
  assert.deepEqual(region(), ["Export stopped. 11 of 14 pages are ready."]);
  assert.ok(page.active === act);
  page.click(act);
  assert.deepEqual(told, ["xpui-alert-act"]);
});

test("done, its colour takes everything, it is read once, and it closes by itself after the time it is given", () => {
  const { copy, root, pass, region, told, says, part } = open({ closesMs: 5000 });
  const run = copy.start(WORDS);
  pass(900);
  run.done(DONE);
  pass(800);
  assert.deepEqual([says(), root.getAttribute("data-xpui-cover"), root.getAttribute("data-xpui-settled"), part("mark")!.getAttribute("data-xpui-form")], ["Export finished / All 14 pages are ready.", "on", "", "strip"]);
  assert.deepEqual(region(), ["Export finished. All 14 pages are ready."]);
  pass(3800);
  assert.equal(root.hasAttribute("hidden"), false);
  pass(2500);
  assert.deepEqual([root.hasAttribute("hidden"), told], [true, ["xpui-alert-close"]]);
});

test("nothing but the surface draws its corner, and what wears the colour keeps it as long as it is there", () => {
  const { part, copy, root, pass } = open({ tone: "trouble", counts: false });
  const accents = (): (string | null)[] => ["mark", "around", "cover", "surface"].map((name) => part(name)!.getAttribute("data-xpui-accent"));
  const wears = (): (string | null)[] => ["wears", "sweeps"].map((name) => root.getAttribute(`data-xpui-${name}`));
  assert.equal(part("surface")!.nodes.length, 0);
  assert.deepEqual(accents(), ["berry", "berry", "berry", "berry"]);
  const run = copy.start();
  assert.deepEqual([accents(), wears()], [[null, null, "berry", "berry"], [null, null]], "the strip is the work's");
  pass(900);
  run.done();
  assert.deepEqual(wears(), ["done", ""]);
  pass(1500);
  copy.show({ title: "Not saved" });
  assert.deepEqual([root.getAttribute("data-xpui-state"), ...wears()], [null, "done", ""], "it goes in the colour it came in");
  pass(1500);
  assert.deepEqual([accents(), wears()], [["berry", "berry", "berry", "berry"], [null, null]]);
  copy.start();
  copy.destroy();
  assert.deepEqual(accents(), ["berry", "berry", "berry", "berry"]);
});

test("stopped in the middle of a run, the rest of that run writes nothing", () => {
  for (const stop of ["show", "reset"] as const) {
    const { copy, pass, look, root } = open();
    const fresh = look();
    const run = copy.start(WORDS);
    const steps = [10, 11, 12, 13, 14].map((ready, i) => setTimeout(() => run.step({ ready, title: "Exporting" }), 700 * (i + 1)));
    setTimeout(() => run.done(DONE), 4200);
    pass(1800);
    copy[stop]({ title: "Export stopped", text: "9 of 14 pages are ready.", ready: 9 });
    assert.equal(run.signal.aborted, true, stop);
    pass(7000);
    assert.deepEqual([look(), steps.length], [fresh, 5], stop);
    const other = copy.start({ title: "Again" });
    run.fail({ title: "Old" });
    pass(900);
    assert.deepEqual([other.signal.aborted, root.getAttribute("data-xpui-state")], [false, "working"]);
  }
});

test("who points at it or is on it with the keyboard keeps it open, and a mouse that only lies there does not", () => {
  const its = open({ closesMs: 5000 });
  its.act.focus();
  its.page.byKey = true;
  its.copy.start(WORDS).done(DONE);
  its.pass(9000);
  assert.deepEqual([its.root.hasAttribute("hidden"), its.page.active === its.root], [false, true]);
  its.before.focus();
  its.pass(7000);
  assert.equal(its.root.hasAttribute("hidden"), true);

  const { copy, page, root, pass } = open({ closesMs: 5000 });
  const move = (screenX: number): void => page.pointer("pointermove", root, { screenX, screenY: 5 });
  move(5);
  copy.start(WORDS).done(DONE);
  pass(1500);
  move(5); // the browser sends this one
  pass(3000);
  move(6);
  pass(9000);
  assert.equal(root.hasAttribute("hidden"), false);
  page.pointer("pointerleave", root);
  pass(7000);
  assert.equal(root.hasAttribute("hidden"), true);
});

test("Escape closes it once it is done, and the focus goes to where it came from", () => {
  const { copy, act, before, page, root, pass } = open();
  before.focus();
  act.focus();
  const run = copy.start(WORDS);
  pass(900);
  page.press("Escape");
  run.done(DONE);
  pass(900);
  assert.equal(root.hasAttribute("hidden"), false);
  page.press("Escape");
  assert.ok(page.active === before);
  pass(1200);
  assert.equal(root.hasAttribute("hidden"), true);
});

test("if nobody says otherwise it stays", () => {
  const { copy, root, pass } = open();
  copy.start(WORDS).done(DONE);
  pass(30000);
  assert.equal(root.hasAttribute("hidden"), false);
});

test("nothing that gives it its size leaves its place, from the first press to the end", () => {
  const { copy, root, pass, part } = open();
  const inPlace = (): unknown[] => [part("mark")!.getAttribute("data-xpui-form"), part("answer")!.parentNode === part("inner"), part("words")!.parentNode === part("message")];
  const room = (): string[] => [...root.querySelectorAll(".xpui-alert__room")].map((one) => Array.from(one.children as unknown as ArrayLike<Item>, (line) => line.textContent).join(" / "));
  const [places, named] = [inPlace(), room()];
  assert.deepEqual(named, ["Exporting / 14 pages in all.", "Export finished / All 14 pages are ready.", "Export stopped / The pages so far are kept."], "what it will say has its room before the first press");
  const same = (): void => {
    assert.deepEqual(inPlace(), places);
    assert.deepEqual(room().slice(0, named.length), named);
    assert.equal(root.getAttribute("data-xpui-moving"), null);
  };
  for (const end of ["fail", "done"] as const) {
    const run = copy.start(WORDS);
    pass(900, same);
    run[end](DONE);
    pass(1500, same);
  }
  assert.equal(room().at(-1), "Export stopped / 9 of 14 pages are ready.", "and what it said before keeps its own");
});

test("the next label is ready before the old one leaves the counted alert", () => {
  const { copy, root, pass } = open();
  const on = (layer: string): string => Array.from(root.querySelector(`.xpui-alert__${layer} .xpui-alert__copy`)!.children as unknown as ArrayLike<Item>, (line) => line.textContent).join(" / ");
  const run = copy.start(WORDS);
  const next = root.querySelector(".xpui-alert__block .xpui-alert__copy")!;
  assert.equal(next.getAttribute("aria-hidden"), "true");
  assert.deepEqual(Array.from(next.children as unknown as ArrayLike<Item>, (line) => line.textContent), ["Exporting", "14 pages in all."]);
  pass(900);
  run.done(DONE);
  assert.equal(on("cover"), "Export finished / All 14 pages are ready.");
});

test("it comes and goes softly, and what can't wait is said at once", () => {
  const { copy, root, pass, tall, told, part } = open({}, { hidden: true });
  copy.show({ title: "Export stopped", text: "The disk is full." });
  assert.equal(root.hasAttribute("hidden"), false);
  pass(40);
  assert.ok(Number(tall()) > 0 && Number(tall()) < 72);
  assert.deepEqual([part("said")!.getAttribute("role"), part("said")!.textContent], ["alert", "Export stopped. The disk is full."]);
  pass(1500);
  assert.deepEqual([tall(), root.hasAttribute("data-xpui-moving"), root.hasAttribute("data-xpui-cover")], ["", false, false]);
  pass(7000);
  assert.equal(part("said"), null, "nobody comes across it twice");
  copy.close();
  pass(1500);
  assert.deepEqual([root.hasAttribute("hidden"), told], [true, ["xpui-alert-close"]]);
});

test("closed and shown again in the middle, it stays", () => {
  for (const ms of [40, 200, 400, 500]) {
    const { copy, root, pass, told, look } = open();
    const fresh = look();
    copy.close();
    pass(ms);
    copy.show();
    pass(1500);
    assert.deepEqual([look(), root.hasAttribute("data-xpui-moving"), told], [fresh, false, []], `${ms} ms`);
  }
});

test("nothing ends with a jump: the last step is under a pixel, and what a movement needs stays to its end", () => {
  type Its = ReturnType<typeof open>;
  const WIDE = 2400;
  const ways: Record<string, (its: Its) => void> = {
    "done and closed": (its) => {
      const run = its.copy.start(WORDS);
      watch(its, 1200);
      run.done(DONE);
      watch(its, 8000);
    },
    failed: (its) => {
      const run = its.copy.start(WORDS);
      watch(its, 1200);
      run.fail(WORDS);
      watch(its, 1500);
    },
    "shown in the middle of a run": (its) => {
      its.copy.start(WORDS);
      watch(its, 260);
      its.copy.show(WORDS);
      watch(its, 1500);
    },
    "started again once it was done": (its) => {
      its.copy.start(WORDS).done(DONE);
      watch(its, 1500);
      its.copy.start(WORDS);
      watch(its, 1500);
    },
    "closed, and shown on the way": (its) => {
      its.copy.close();
      watch(its, 300);
      its.copy.show(WORDS);
      watch(its, 2000);
    },
    "started while it closes": (its) => {
      its.copy.close();
      watch(its, 420);
      its.copy.start(WORDS);
      watch(its, 2000);
    },
  };
  const styled = ({ part }: Its, name: string): number => Number((part("panel")!.style as unknown as CSSStyleDeclaration).getPropertyValue(`--xpui-alert-${name}`));
  function watch(its: Its, ms: number): void {
    const { root, pass } = its;
    let last = { covered: styled(its, "covered"), run: styled(its, "run") };
    pass(ms, () => {
      const now = { covered: styled(its, "covered"), run: styled(its, "run") };
      if (root.hasAttribute("hidden")) return;
      const isCovered = last.covered === 1 || now.covered === 1; // what lies under the whole colour can't be seen
      for (const name of ["covered", "run"] as const) {
        if (now[name] === last[name] || (now[name] !== 0 && now[name] !== 1) || (name === "run" && isCovered)) continue;
        assert.ok(Math.abs(now[name] - last[name]) * WIDE < 1, `${name} goes from ${last[name]} to ${now[name]} in one frame`);
      }
      if (!root.hasAttribute("data-xpui-run")) assert.equal(now.run, 0);
      if (!root.hasAttribute("data-xpui-cover")) assert.equal(now.covered, 0);
      last = now;
    });
  }
  for (const [name, way] of Object.entries(ways)) {
    const its = open({ closesMs: 2000 });
    its.part("panel")!.box.width = WIDE;
    way(its);
    assert.equal(its.root.hasAttribute("data-xpui-moving"), false, name);
  }
});

test("it opens and closes in whole pixels of the screen, and its last pixels fade softly all the same", () => {
  const its = open();
  Object.assign((its.page.document as unknown as { defaultView: object }).defaultView, { devicePixelRatio: 1.5 });
  const seen = { high: new Set<number>(), fades: new Set<string>() };
  const look = (): void => {
    if (!its.root.hasAttribute("data-xpui-moving")) return;
    seen.high.add(Number(its.tall()));
    seen.fades.add((its.root.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-alert-fades"));
  };
  its.copy.close();
  its.pass(2500, look);
  its.copy.show();
  its.pass(2500, look);
  for (const high of seen.high) assert.ok(Math.abs(high * 1.5 - Math.round(high * 1.5)) < 1e-9, `${high}px is no whole number of pixels`);
  assert.ok(seen.high.size > 10 && seen.high.has(72));
  assert.ok([...seen.fades].filter((share) => Number(share) > 0 && Number(share) < 1).length > 1);
  assert.equal(its.tall(), "");
});

test("called back while it closes, what stands below it gets its whole distance back", () => {
  // a column with a gap of 12px and a margin of 5px of its own. On its way the alert has another margin and another height
  const has = new Map([["data-xpui-moving", "fits"]]);
  const parent = { offsetWidth: 400, getBoundingClientRect: () => ({ width: 400, top: 0 }) };
  const high = (): number => (has.has("hidden") ? 0 : has.has("data-xpui-moving") ? 20 - 9 : 72 + 5 + 12);
  const root = {
    parentElement: parent, nextElementSibling: { getClientRects: () => [], nextElementSibling: { getClientRects: () => [{}], getBoundingClientRect: () => ({ top: high() }) } }, // the first one isn't shown
    ownerDocument: { defaultView: { getComputedStyle: () => ({ marginBlockEnd: has.has("data-xpui-moving") ? "-9px" : "5px" }) } },
    hasAttribute: (name: string) => has.has(name), getAttribute: (name: string) => has.get(name) ?? null,
    setAttribute: (name: string, value: string) => has.set(name, value), removeAttribute: (name: string) => has.delete(name),
    toggleAttribute: (name: string, on: boolean) => (on ? has.set(name, "") : has.delete(name)),
  };
  assert.deepEqual(roomBelow(root as unknown as HTMLElement, 72), { below: 17, own: 5 });
  assert.deepEqual([...has], [["data-xpui-moving", "fits"]], "and it is on its way as before");
});

test("closed in the middle of a run or once it was done, a later start has its strip again", () => {
  for (const end of [(): void => {}, (run: ReturnType<ReturnType<typeof open>["copy"]["start"]>): void => run.done(DONE)]) {
    const { copy, root, pass, part, says } = open();
    end(copy.start(WORDS));
    pass(900);
    copy.close();
    pass(1500);
    assert.equal(root.hasAttribute("hidden"), true);
    copy.start(WORDS);
    pass(1500);
    assert.deepEqual([root.getAttribute("data-xpui-run"), root.hasAttribute("data-xpui-settled"), part("mark")!.getAttribute("data-xpui-form"), says()], ["on", false, "strip", "Exporting / 14 pages in all."]);
  }
});

test("called back at once, it stays", () => {
  for (const ms of [0, 20, 60, 120]) {
    const { copy, root, pass } = open();
    copy.show();
    pass(1500);
    copy.close();
    pass(ms);
    copy.show();
    pass(3000);
    assert.deepEqual([root.hasAttribute("hidden"), root.hasAttribute("inert"), root.getAttribute("data-xpui-moving"), root.getAttribute("data-xpui-cover")], [false, false, null, null], `after ${ms} ms`);
  }
});

test("started while it is hidden or on its way out, its room opens softly", () => {
  const { copy, root, pass, tall } = open({}, { hidden: true });
  copy.start(WORDS);
  assert.ok(Number(tall()) < 5, "it begins low");
  pass(1800);
  assert.deepEqual([root.getAttribute("data-xpui-moving"), root.getAttribute("data-xpui-run"), root.hasAttribute("hidden")], [null, "on", false]);
  copy.close();
  pass(400);
  copy.start(WORDS);
  pass(2500);
  assert.deepEqual([root.getAttribute("data-xpui-moving"), root.getAttribute("data-xpui-run"), root.hasAttribute("hidden"), root.hasAttribute("inert")], [null, "on", false, false]);
});

test("on its way out it takes no focus", () => {
  const { copy, root, act, page, pass } = open();
  act.focus();
  copy.close();
  assert.ok(root.hasAttribute("inert"));
  act.focus();
  assert.ok(page.active !== act);
  pass(2000);
  assert.deepEqual([root.hasAttribute("hidden"), root.hasAttribute("inert")], [true, false]);
});

test("a notice is read politely", () => {
  const { copy, part, pass, region } = open({ tone: "notice", counts: false }, { hidden: true });
  copy.show();
  pass(300);
  assert.deepEqual([part("said"), region()], [null, ["Files are read-only. Only the owner can change them."]]);
});

test("it is named by its title, also twice on a page, and nothing drawn is read", () => {
  const one = open();
  const two = open({}, { page: one.page });
  assert.notEqual(one.part("title")!.id, two.part("title")!.id);
  for (const { root, part } of [one, two]) assert.equal(root.getAttribute("aria-labelledby"), part("title")!.id);
  assert.equal(one.root.localName, "section");
  for (const drawn of [...one.root.querySelectorAll("svg"), one.part("count")!]) assert.ok(drawn.closest('[aria-hidden="true"]'));
});

test("with less movement everything is there at once, and the share shows", () => {
  const { copy, page, root, says, pass, part } = open({}, { hidden: true });
  page.prefersReduced(true);
  copy.show({ title: "Now" });
  pass(20);
  assert.deepEqual([says(), root.hasAttribute("data-xpui-moving"), root.hasAttribute("data-xpui-cover")], ["Now / 9 of 14 pages are ready.", false, false]);
  const run = copy.start(WORDS);
  run.step({ ready: 14 });
  pass(20);
  assert.deepEqual([says(), root.getAttribute("data-xpui-run"), (part("panel")!.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-alert-at")], ["Exporting / 14 pages in all.", "on", "1"]);
  copy.close();
  pass(20);
  assert.equal(root.hasAttribute("hidden"), true);
});

test("destroy leaves the page as it was, at any moment, and calls after it do nothing", () => {
  type Its = ReturnType<typeof open>;
  const all = ({ root }: Its): unknown[] => [root, ...root.inside()].map((item) => [item.localName, [...item.given].filter(([name, value]) => name !== "style" || value !== "").sort(), item.nodes.filter((node) => typeof node === "string")]);
  const [clean] = fakePage().read(markup({})) as [Item];
  for (const act of [() => {}, ({ copy }: Its) => copy.start(WORDS), ({ copy }: Its) => copy.start(WORDS).done(DONE), ({ copy }: Its) => copy.close(), ({ copy }: Its) => (copy.close(), copy.show({ title: "New" }))]) {
    for (const ms of [0, 60, 200, 2000]) {
      const its = open();
      act(its as never);
      its.pass(ms);
      its.copy.destroy();
      assert.deepEqual(all(its), all({ root: clean } as Its), `${act}, ${ms} ms`);
      its.copy.show();
      its.copy.start({ title: "Late" }).done();
      its.pass(1000);
      assert.deepEqual([its.says(), its.page.waiting()], ["Export stopped / 9 of 14 pages are ready.", 0]);
    }
  }
});

test("inside another piece it lives as long as that piece", () => {
  const page = fakePage();
  const [around] = page.read(`<div>${alertMarkup({ title: "Saved here only", tone: "notice", place: "below", className: "theirs", level: 2, hidden: true })}</div>`) as [Item];
  page.body.append(around);
  const root = around.querySelector(".theirs")!;
  assert.deepEqual([root.getAttribute("data-xpui-tone"), root.getAttribute("data-xpui-place"), root.hasAttribute("hidden"), around.querySelector("h2")!.textContent, around.querySelector("button")], ["notice", "below", true, "Saved here only", null]);
  const life = new AbortController();
  const [alert] = mountAlerts(asRoot(around), life.signal);
  alert!.show();
  assert.equal(root.hasAttribute("hidden"), false);
  life.abort();
  assert.equal(root.hasAttribute("hidden"), true);
});

test("its demos end as they began", async () => {
  for (const values of [{}, ...["trouble", "warning", "notice"].map((tone) => ({ tone, counts: false })), { answer: false }]) {
    await checkDemo(demoFor(values as never) ?? demo, () => {
      const { page, copy, look, act, says } = open(values);
      return { page, copy, look, speaks: says, ...(act && { use: () => page.click(act) }) };
    });
  }
});
