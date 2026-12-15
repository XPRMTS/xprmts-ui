import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { FINGER_MS } from "../../behaviours/touch.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demoFor } from "./demo.ts";
import { piece } from "./piece.ts";
import { mount } from "./rating.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

const style = (item: Item): CSSStyleDeclaration => item.style as unknown as CSSStyleDeclaration;

function open(mode = "half") {
  const page = fakePage();
  const values = normalizeValues(piece, { mode });
  const [root] = page.read(String(piece.markup(attributes(rootAttributes(piece, values)), values))) as [Item];
  page.body.append(root);
  const input = root.querySelector("input")!;
  if (input) Object.assign(input, { form: page.body });
  const copy = mount(asRoot(root));
  const changes: string[] = [];
  root.addEventListener("change", (() => changes.push(input.value)) as never);
  const score = root.querySelector(".xpui-rating__score")!;
  const number = () => score.querySelectorAll("span").find((n) => style(n).opacity === "1")?.textContent ?? score.textContent;
  const part = (n: number) => root.querySelector(`[data-xpui-score="${n}"]`)!;
  const fire = (n: number) => style(root.querySelectorAll(".xpui-rating__fire")[n - 1]!);
  const look = () => [
    number(), input?.value, input?.getAttribute("aria-valuetext"),
    root.querySelectorAll("path, g").map((el) => [style(el).transform, style(el).opacity]),
  ];
  return { page, root, copy, input, changes, part, fire, look, number, use: () => page.click(part(2)) };
}

test("pointing changes only the drawing, leaving reverses it softly and a second press clears the form value", () => {
  const { page, input, root, changes, part, fire, look, number } = open();
  const start = look();
  assert.deepEqual([input.getAttribute("type"), input.getAttribute("name"), input.getAttribute("step"), input.value], ["range", "rating", "0.5", "3.5"]);
  assert.equal(fire(4).transform, "scale(0.75, 0.6)");
  page.pointer("pointerover", part(5));
  page.frames(4);
  assert.deepEqual([number(), input.value, input.getAttribute("aria-valuetext"), changes.length], ["5.0", "3.5", "3.5 of 5", 0]);
  const between = fire(5).transform;
  assert.ok(Number(fire(5).opacity) > 0 && Number(fire(5).opacity) < 1);
  page.pointer("pointerleave", root.querySelector(".xpui-rating__steps")!);
  assert.equal(fire(5).transform, between);
  page.frames(90);
  assert.deepEqual(look(), start);
  assert.equal(page.waiting(), 0);
  page.click(part(3.5));
  assert.deepEqual([number(), input.value, input.getAttribute("aria-valuetext")], ["–", "0", "No rating"]);
  part(1.5).click(); // a click without a pointerdown
  assert.equal(input.getAttribute("aria-valuetext"), "1.5 of 5");
  page.press(" ");
  assert.deepEqual(changes, ["0", "1.5", "0"]);
  page.body.dispatchEvent(new Event("reset", { bubbles: true }));
  input.value = "3.5"; // what the browser does after the event
  mock.timers.tick(1);
  page.frames(90);
  assert.deepEqual(look(), start);
});

test("a scroll leaves no trace, a finger sliding across whole steps commits just once, and reduced motion needs no frame", () => {
  const { page, root, input, changes, copy, part, number, fire } = open("whole");
  root.setAttribute("dir", "rtl");
  page.prefersReduced(true);
  assert.equal(input.getAttribute("step"), "1");
  assert.equal(root.querySelectorAll("[data-xpui-score]").length, 5);
  const touch = (event: string, n: number) => page.pointer(event, part(n), { pointerType: "touch" });
  touch("pointerdown", 1);
  mock.timers.tick(FINGER_MS - 1);
  assert.equal(number(), "4");
  touch("pointercancel", 1);
  mock.timers.tick(FINGER_MS);
  assert.deepEqual([number(), changes.length], ["4", 0]);
  touch("pointerdown", 1);
  mock.timers.tick(FINGER_MS);
  touch("pointerover", 3);
  touch("pointermove", 3);
  assert.deepEqual([number(), input.value, fire(3).opacity, fire(4).opacity], ["3", "4", "0.68", "0"]);
  touch("pointerup", 3);
  part(3).click();
  assert.deepEqual(changes, ["3"]);
  assert.deepEqual([fire(3).opacity, input.getAttribute("aria-valuetext"), page.waiting()], ["1", "3 of 5", 0]);
  input.value = "2"; // one step from the native slider
  input.dispatchEvent(new Event("input", { bubbles: true }));
  assert.deepEqual([number(), input.getAttribute("aria-valuetext")], ["2", "2 of 5"]);
  copy.destroy();
  page.click(part(5));
  assert.equal(input.value, "2");
  assert.equal(root.hasAttribute("data-xpui-ready"), false);
});

test("the average has no control, and stopping a demo never changes the score", async () => {
  const { page, root, number } = open("average");
  assert.deepEqual([number(), root.getAttribute("aria-label"), page.stops().length, page.waiting()], ["4.2", "Average rating, 4.2 of 5", 0, 0]);
  assert.equal(root.querySelectorAll(".xpui-rating__sign").length, 5);
  for (const mode of ["half", "whole", "average"]) await checkDemo(demoFor({ mode }), () => open(mode));
});
