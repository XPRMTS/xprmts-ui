import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { fakePage, Item } from "../dialog/fake-page.ts";
import { demo } from "./demo.ts";
import { writeName } from "./hand.ts";
import { emptyStroke, pen, type Stroke } from "./pen.ts";
import { piece } from "./piece.ts";
import { CHANGE, mount } from "./signature-pad.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** How many corners a shape has: enough to tell whether there is ink, and how much. */
class Shape {
  corners = 0;
  moveTo(): void { this.corners++; }
  lineTo(): void { this.corners++; }
  arc(): void { this.corners++; }
  closePath(): void {}
}

function open(still = false) {
  const page = fakePage(), values = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const part = (name: string): Item => root.querySelector(`.xpui-signature-pad__${name}`)!;
  const input = part("name"), sent = part("sent");
  let fault = "";
  Object.assign(input, {
    setCustomValidity: (text: string) => { fault = text; }, setSelectionRange(from: number, to: number) { Object.assign(input, { selectionStart: from, selectionEnd: to }); },
    selectionStart: 0, selectionEnd: 0,
  });
  Object.assign(page.window, { Path2D: Shape, devicePixelRatio: 2 });
  root.box = { left: 10, top: 20, width: 440, height: 220 };
  part("line").box = { left: 30, top: 120, width: 400, height: 54 };
  const layer = (canvas: Item): (() => number) => {
    let marks = 0;
    const nothing = (): void => {};
    const context = { canvas, setTransform: nothing, save: nothing, restore: nothing, scale: nothing, translate: nothing, clearRect: () => { marks = 0; }, fill: ({ corners }: Shape) => { marks += corners; } };
    Object.assign(canvas, { getContext: () => context, box: root.box });
    return () => marks;
  };
  const dry = layer(part("dry")), wet = layer(part("wet"));
  const copy = mount(asRoot(root), still ? { motion: "reduced" } : {});
  const actions: string[] = [];
  root.addEventListener(CHANGE, ((event: CustomEvent) => actions.push(event.detail.action)) as never);
  const draw = (y = 60, count = 30): void => {
    const at = (i: number): object => ({ clientX: 40 + i * 5, clientY: y + (i % 7), timeStamp: i * 8 });
    page.pointer("pointerdown", root, at(0));
    for (let i = 1; i < count; i++) page.pointer("pointermove", root, at(i));
    page.pointer("pointerup", root, at(count - 1));
  };
  const type = (text: string): void => {
    Object.assign(input, { value: text, selectionStart: text.length, selectionEnd: text.length });
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  return { page, root, copy, input, sent, part, actions, dry, wet, draw, type, fault: () => fault, use: () => draw(),
    look: () => [dry(), wet(), sent.value, input.value, root.hasAttribute("data-xpui-signed"), part("undo").hasAttribute("data-xpui-there")] };
}

test("the line is levelled, within its limits, without knots where the hand rests, pointed, and the same however often it was drawn on the way", () => {
  const write = (each: boolean): Stroke => {
    const s = emptyStroke(), nib = pen(s);
    let t = 0;
    // along a slope in the whole pixels of a mouse, and a rest of a third of a second that trembles
    for (let i = 0; i < 300; i++) {
      const rests = i >= 140 && i < 180;
      nib.move(Math.round(20 + (rests ? 140 : i) * 1.1) + (rests ? i % 2 : 0), Math.round(80 - (rests ? 140 : i) * 0.31), t += 8);
      if (each) nib.show();
    }
    nib.show();
    return s;
  };
  const line = write(true), once = write(false), n = line.x.length;
  assert.equal(n, once.x.length);
  for (let i = 0; i < n; i++) assert.ok(Math.abs(line.x[i]! - once.x[i]!) + Math.abs(line.y[i]! - once.y[i]!) + Math.abs(line.r[i]! - once.r[i]!) < 1e-6);
  const inner = line.r.slice(30, -30);
  assert.ok(Math.max(...inner) < 1.9 && Math.min(...inner) > 0.5, "the width has limits");
  assert.ok(Math.max(...inner) / Math.min(...inner) < 1.5, "no knot where it rested");
  assert.ok(line.r[0]! < 0.4 && line.r.at(-1)! < 0.4, "pointed at both ends");
  assert.deepEqual([line.x[0]!, line.y[0]!, line.x.at(-1)!, line.y.at(-1)!].map((v) => Math.round(v * 1e6) / 1e6), [20, 80, Math.round(20 + 299 * 1.1), Math.round(80 - 299 * 0.31)], "it begins and ends under the pointer");
  const off = line.y.slice(30, -30).map((y, i) => Math.abs(y - (80 - (line.x[i + 30]! - 20) * 0.31 / 1.1)));
  assert.ok(Math.max(...off) < 0.8, `no steps: ${Math.max(...off)}`);
});

test("ink runs from the pen, dries, and nothing moves after that; Undo takes one stroke and gives back a cleared sheet", () => {
  const { page, root, sent, part, actions, dry, wet, draw, copy, fault } = open();
  assert.equal(fault(), "Please sign here");
  draw(60);
  page.frames(2);
  assert.deepEqual([wet() > 0, dry()], [true, 0]);
  assert.equal(sent.value, copy.toSVG());
  assert.match(sent.value, /^<svg [^>]*viewBox="0 0 440 220"[^>]*><path d="M[-\d. aczM]+"\/><\/svg>$/);
  page.frames(70);
  assert.ok(dry() > 0 && wet() === 0);
  assert.equal(page.waiting(), 0);
  draw(140);
  page.frames(120);
  const both = sent.value, ink = dry();
  part("undo").click();
  assert.equal(sent.value.match(/<path /g)?.length, 1);
  page.frames(3);
  assert.ok(wet() > 0 && dry() < ink);
  page.frames(60);
  assert.equal(wet(), 0);
  draw(140);
  part("clear").click();
  assert.deepEqual([sent.value, sent.disabled, part("clear").hasAttribute("data-xpui-there"), part("undo").hasAttribute("data-xpui-there")], ["", true, false, true]);
  assert.ok(root.hasAttribute("data-xpui-signed"), "the words wait for the last of the ink");
  page.frames(60);
  assert.ok(!root.hasAttribute("data-xpui-signed"));
  part("undo").click();
  assert.equal(sent.value, both);
  page.frames(200);
  assert.equal(dry(), ink);
  assert.deepEqual([page.waiting(), actions.join(" ")], [0, "stroke stroke undo stroke clear undo"]);
});

test("a typed name is written by the same pen: what stays is not written again, a strange sign shows the field itself, and a tap is for typing", async () => {
  const { page, root, copy, input, sent, type, dry, part, fault } = open(true);
  page.pointer("pointerdown", root, { clientX: 100, clientY: 80, timeStamp: 0 });
  page.pointer("pointerup", root, { clientX: 100, clientY: 80, timeStamp: 60 });
  root.click();
  assert.ok(page.active === input);
  assert.equal(sent.value, "");
  type("A. Sample");
  page.frames(2);
  assert.ok(dry() > 0);
  const whole = sent.value;
  type("A. Sampl");
  part("undo").click();
  assert.deepEqual([input.value, sent.value, fault()], ["A. Sample", whole, ""]);
  type("Ανθή <&>");
  assert.ok(root.hasAttribute("data-xpui-plain"));
  assert.match(copy.toSVG(), /<text [^>]*>Ανθή &lt;&amp;&gt;?<\/text>|&lt;&amp;>/);
  type("");
  copy.sign("Ada");
  assert.match(sent.value, /<path /);
  copy.sign("");
  page.frames(2);
  assert.deepEqual([copy.check(), dry(), page.waiting()], [false, 0, 0]);
  assert.equal(part("wrong").querySelector("span")!.textContent, "Please sign here");

  const long = writeName("Sample of a rather long name indeed", 1, 20, 420)!;
  assert.ok(Math.max(...long.strokes.flatMap(({ s }) => s.x)) < 421);
  for (const sign of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,-'’&ßøłØŁéèêëöçñšåíïÅÉÜ") assert.ok(writeName(sign, 1, 20, 420), `${sign} can be written`);
  for (const { ends, s } of writeName("Nila", 1, 20, 420)!.strokes) assert.ok(ends[0] === 0 && ends.at(-1) === s.x.length && ends.every((end, i) => !i || end >= ends[i - 1]!));
  copy.destroy();
  await checkDemo(demo, open);
});
