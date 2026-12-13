import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { CHANGE, mount } from "./range-slider.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open({ rtl = false, still = false, minGap = 4, from = "", to = "" } = {}) {
  const page = fakePage();
  const values = normalizeValues(piece, { minGap });
  let markup = piece.markup(attributes(rootAttributes(piece, values)), values as never).toString();
  if (from) markup = markup.replace(/(name="from"[^>]*value=")\d+/, `$1${from}`);
  if (to) markup = markup.replace(/(name="to"[^>]*value=")\d+/, `$1${to}`);
  const [root] = page.read(markup) as [Item];
  const [form] = page.read("<form></form>") as [Item];
  page.body.append(form);
  form.append(root);
  if (rtl) root.setAttribute("dir", "rtl");
  const part = (name: string) => root.querySelectorAll(`.xpui-range-slider__${name}`);
  const bar = part("bar")[0]!;
  root.box.width = bar.box.width = 317; // three pixels per step, plus the two handles and their shared edge
  bar.box.height = 44;
  const [low, high] = root.querySelectorAll("input") as [Item, Item];
  for (const item of [low, high]) Object.assign(item, { form, defaultValue: item.value });
  const copy = mount(asRoot(root), { motion: still ? "reduced" : "auto" });
  const heard: string[] = [];
  root.addEventListener(CHANGE, (({ detail }: CustomEvent) => heard.push(`${detail.from}..${detail.to}`)) as never);
  const point = (type: string, x: number, on = bar, pointerType = "mouse") =>
    page.pointer(type, on, { pointerType, clientX: rtl ? 317 - x : x, clientY: 22, buttons: type === "pointerup" ? 0 : 1 });
  const transforms = (name: string) => part(name).map((item) => (item.style as unknown as CSSStyleDeclaration).transform);
  const look = () => [low.value, high.value, ...["number", "digits", "handle", "window", "band"].flatMap(transforms)];
  const use = () => {
    point("pointerdown", 110);
    point("pointermove", 155);
    point("pointerup", 155);
  };
  return { page, copy, form, root, bar, part, low, high, heard, point, transforms, look, use };
}

test("one rigid span, even on reversal and at the ends, with one result on release", () => {
  const { page, copy, low, high, heard, point, transforms, bar } = open();
  assert.deepEqual([low.getAttribute("name"), low.value, high.getAttribute("name"), high.value], ["from", "20", "to", "60"]);
  const band = transforms("band")[0];
  const start = transforms("window")[0];
  point("pointerdown", 111);
  let reads = 0;
  const box = bar.getBoundingClientRect.bind(bar);
  bar.getBoundingClientRect = () => { reads++; return box(); };
  for (const [x, from] of [[141, 30], [800, 60], [-40, 0], [126, 25]] as const) {
    point("pointermove", x);
    assert.deepEqual([low.value, high.value, heard.length], [String(from), String(from + 40), 0]);
    page.frames(3);
    assert.equal(transforms("band")[0], band);
    assert.notEqual(transforms("window")[0], start);
  }
  point("pointerup", 126);
  assert.deepEqual(heard, ["25..65"]);
  assert.equal(reads, 0);
  page.frames(120);
  assert.equal(transforms("window")[0], "translateX(78px)"); // the handle starts at 75, and the block under it
  assert.equal(page.waiting(), 0);
  point("pointerdown", 208);
  point("pointermove", 0);
  assert.deepEqual([low.value, high.value], ["25", "29"]);
  page.press("Escape");
  point("pointerup", 0);
  assert.deepEqual([low.value, high.value, heard.length], ["25", "65", 1]);
  copy.destroy();
});

test("the block ends under both handles, at every value and on the way, and at 100 the handle covers the end of the bar", () => {
  const { page, copy, transforms, low, high, point } = open({ minGap: 0 });
  const numbers = (text: string) => [...text.matchAll(/-?[\d.]+(?=px|\))/g)].map(([n]) => Number(n));
  const isUnder = (says: string) => {
    const [[frame], [band]] = [numbers(transforms("window")[0]!), numbers(transforms("band")[0]!)];
    const [[left, a], [right, b]] = transforms("handle").map((text) => [numbers(text)[0]!, numbers(text)[1]! * 100]) as [[number, number], [number, number]];
    const [start, end] = [frame!, frame! + band! + 317]; // the window cuts the block on the left, the block itself ends on the right
    assert.ok(start - left > 2.99 && left + a - start > 2.99, `${says}: left, ${left} to ${left + a}, the block from ${start}`);
    assert.ok(end - right > 2.99 && right + b - end > 2.99, `${says}: right, ${right} to ${right + b}, the block to ${end}`);
    return right + b;
  };
  const set = (item: typeof low, value: number) => {
    item.value = String(value);
    item.dispatchEvent(new Event("input", { bubbles: true }));
  };
  for (let value = 0; value <= 100; value++) {
    set(high, 100);
    set(low, value);
    for (let i = 0; i < 4; i++) {
      page.frames(1);
      isUnder(`${value} to 100, on the way`);
    }
    page.frames(120);
    assert.equal(isUnder(`${value} to 100`).toFixed(3), "318.000", "one pixel beyond the bar, which cuts it");
    set(low, 0);
    set(high, value);
    page.frames(120);
    isUnder(`0 to ${value}`);
  }
  point("pointerdown", 4);
  point("pointermove", 90);
  for (let i = 0; i < 40; i++) {
    page.frames(1);
    isUnder("held");
  }
  point("pointerup", 90);
  copy.destroy();
});

test("the ends stop in order, numbers stay clear, and a cancelled touch or form reset gives the pair back", () => {
  const { page, copy, low, high, heard, point, part, form, transforms } = open({ rtl: true, still: true, minGap: 3 });
  point("pointerdown", 64);
  point("pointermove", 310);
  point("pointerup", 310);
  assert.deepEqual([low.value, high.value, (low as unknown as HTMLInputElement).max, (high as unknown as HTMLInputElement).min], ["57", "60", "57", "60"]);
  const [a, b] = transforms("number").map((text) => Number(/(\d+)px/.exec(text)?.[1]));
  assert.ok(b! - a! >= 44);
  const end = part("number")[1]!;
  point("pointerdown", 205, end, "touch");
  mock.timers.tick(400);
  point("pointermove", 207, end, "touch");
  assert.equal(high.value, "60", "it only rests there");
  point("pointermove", 265, end, "touch");
  assert.equal(high.value, "80");
  point("pointercancel", 265, end, "touch");
  assert.deepEqual([low.value, high.value, heard.length], ["57", "60", 1]);
  high.focus();
  page.press("ArrowLeft", { shiftKey: true });
  assert.deepEqual(heard, ["57..60", "58..61"]);
  high.value = "90";
  high.dispatchEvent(new Event("input", { bubbles: true }));
  high.dispatchEvent(new Event("change", { bubbles: true }));
  assert.equal(heard.at(-1), "58..90");
  assert.equal(page.waiting(), 0);
  form.dispatchEvent(new Event("reset", { bubbles: true }));
  mock.timers.tick(1);
  assert.deepEqual([low.value, high.value, heard.length], ["20", "60", 3]);
  copy.destroy();
});

test("a finger that scrolls changes nothing, not for a moment", () => {
  for (const end of ["pointercancel", "pointerup"]) {
    const { page, copy, bar, look, heard, root } = open();
    const was = look();
    let inputs = 0;
    root.addEventListener("input", (() => inputs++) as never);
    const finger = (type: string, by: number) => page.pointer(type, bar, { pointerType: "touch", clientX: 290 + by, clientY: 22 - by * 4, buttons: type === "pointerup" ? 0 : 1 });
    finger("pointerdown", 0);
    for (let by = 0; by < 9; by++) {
      finger("pointermove", by);
      mock.timers.tick(50);
      page.frames(3);
      assert.deepEqual([look(), inputs], [was, 0]);
    }
    finger(end, 9);
    page.frames(120);
    assert.deepEqual([look(), inputs, heard], [was, 0, []], end);
    copy.destroy();
  }
});

test("the numbers never run ahead of the handles, and end on the values, also when it is taken away on its way", () => {
  const { page, copy, point, transforms, low, high } = open();
  const numbers = () => transforms("digits").map((text) => -Number(/-?[\d.]+/.exec(text)![0]) / 20);
  const drawn = () => {
    const [[a], [b, share]] = transforms("handle").map((text) => [...text.matchAll(/-?[\d.]+(?=px|\))/g)].map(([n]) => Number(n))) as [number[], number[]];
    return [a! / 3, (Math.min(317, b! + share! * 100) - 17) / 3];
  };
  point("pointerdown", 68);
  point("pointermove", 8);
  assert.deepEqual([low.value, numbers()[0]], ["0", 20], "the field has it at once, and the number waits for the handle");
  const seen = new Set<number>();
  for (const x of [8, 150, 30]) {
    point("pointermove", x);
    for (let i = 0; i < 6; i++) {
      page.frames(1);
      numbers().forEach((said, at) => assert.ok(Math.abs(said - drawn()[at]!) < 0.51, `${said} beside ${drawn()[at]}`));
      seen.add(numbers()[0]!);
    }
  }
  assert.ok(seen.size > 8);
  page.frames(120);
  assert.deepEqual(numbers().map(String), [low.value, high.value]);
  point("pointermove", 120);
  page.frames(2);
  copy.destroy();
  page.frames(4);
  assert.deepEqual(transforms("digits"), ["", ""], "taken away on its way, nothing draws on");
});

test("the demo gives back both values, even when interrupted", async () => {
  await checkDemo(demo, () => open());
});

test("a value a script has set counts: the next drag starts from it, and refresh() draws it at once", () => {
  const { page, copy, low, high, heard, point, transforms } = open();
  high.value = "80";
  assert.deepEqual(copy.value(), { from: 20, to: 80 });
  page.frames(2);
  const drawn = transforms("handle")[1];
  low.value = "10";
  copy.refresh();
  assert.notEqual(transforms("handle")[1], undefined);
  assert.equal(transforms("handle")[1], drawn, "the end stays where the script put it");
  point("pointerdown", 30);
  point("pointermove", 70);
  point("pointerup", 70);
  assert.deepEqual([low.value, high.value], ["23", "80"]);
  assert.deepEqual(heard, ["23..80"]);
  copy.destroy();
});

test("two values a server wrote closer than the gap stay as written; the next move keeps the gap", () => {
  const { copy, low, high, heard } = open({ from: "30", to: "32" });
  assert.deepEqual([low.value, high.value, heard], ["30", "32", []]);
  assert.deepEqual(copy.value(), { from: 30, to: 32 });
  low.value = "29";
  low.dispatchEvent(new Event("input", { bubbles: true }));
  assert.deepEqual([low.value, high.value], ["28", "32"]);
  copy.destroy();
});

test("with either field disabled no key moves the pair, and refresh() lets go of a hand", () => {
  const { page, copy, low, high, heard, point } = open();
  (low as unknown as HTMLInputElement).disabled = true;
  low.setAttribute("disabled", "");
  high.focus();
  page.press("ArrowRight", { shiftKey: true });
  assert.deepEqual([low.value, high.value, heard], ["20", "60", []]);
  low.removeAttribute("disabled");
  (low as unknown as HTMLInputElement).disabled = false;
  point("pointerdown", 110);
  point("pointermove", 155);
  (low as unknown as HTMLInputElement).disabled = true;
  low.setAttribute("disabled", "");
  copy.refresh();
  assert.deepEqual([low.value, high.value], ["20", "60"], "back where the hand took hold");
  point("pointerup", 155);
  assert.deepEqual(heard, []);
  copy.destroy();
});

test("taken away, it leaves the markup as it came", () => {
  const { page, copy, part, use } = open();
  use();
  page.frames(4);
  copy.destroy();
  page.frames(4);
  for (const name of ["number", "digits", "handle", "window", "band", "light"]) {
    for (const item of part(name)) assert.equal((item.style as unknown as CSSStyleDeclaration).transform || "", "", name);
  }
  assert.deepEqual(part("digits").map((item) => item.textContent), ["", ""]);
});

test("a page's wider limits don't let a script's value out of 0 to 100, and destroy gives them back", () => {
  const { copy, low, high, heard } = open();
  const [from, to] = [low, high] as unknown as [HTMLInputElement, HTMLInputElement];
  copy.destroy();
  to.max = "500";
  from.min = "-50";
  const again = mount(asRoot(high.closest(".xpui-range-slider")!));
  assert.deepEqual([from.min, to.max], ["0", "100"], "a browser keeps a script's value inside these by itself");
  high.value = "300";
  low.value = "21";
  low.dispatchEvent(new Event("input", { bubbles: true }));
  low.dispatchEvent(new Event("change", { bubbles: true }));
  assert.deepEqual([low.value, high.value], ["21", "100"]);
  assert.deepEqual(again.value(), { from: 21, to: 100 });
  assert.ok(heard.every((pair) => !pair.endsWith("..300")), heard.join());
  again.destroy();
  assert.deepEqual([from.min, to.max], ["-50", "500"]);
});

test("a script's value on a field it then disables survives refresh() during a drag; move() leaves a disabled pair alone", () => {
  const { copy, low, high, point } = open();
  point("pointerdown", 110);
  point("pointermove", 155);
  high.value = "90";
  (high as unknown as HTMLInputElement).disabled = true;
  high.setAttribute("disabled", "");
  copy.refresh();
  point("pointerup", 155);
  assert.deepEqual([low.value, high.value], ["20", "90"]);
  copy.move(50);
  assert.deepEqual(copy.value(), { from: 20, to: 90 });
  copy.destroy();
});
