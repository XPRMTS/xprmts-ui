import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { demoFor } from "./demo.ts";
import { events, mount, type Download } from "./download-button.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function example(known = true) {
  const page = fakePage();
  const values = normalizeValues(piece, { known });
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, values)), values as never).toString()) as [Item];
  page.body.append(root);
  const copy = mount(asRoot(root));
  const button = root.querySelector("button")!;
  const fill = root.querySelector(".xpui-download-button__fill")!;
  const share = () => Number((fill.style as unknown as CSSStyleDeclaration).getPropertyValue("--xpui-download-button-share"));
  const name = () => {
    const faces = asRoot(button).querySelector(".xpui-download-button__faces")!.children;
    const active = Array.from(faces).filter((face) => !face.hasAttribute("aria-hidden"));
    assert.equal(active.length, 1);
    const face = active[0]!;
    return face.className.endsWith("__working") ? face.children[0]!.textContent : face.textContent;
  };
  const state = () => root.getAttribute("data-xpui-state");
  const speaks = () => root.querySelector(".xpui-download-button__said")!.textContent;
  const counts = () => root.querySelectorAll(".xpui-download-button__count").map((at) => at.textContent);
  const error = () => root.querySelector(".xpui-download-button__error")!.textContent;
  const look = () => [name(), state(), share(), speaks(), state() === "working" && counts(), state() === "failed" && error()];
  return { page, copy, button, root, share, name, state, speaks, counts, error, look, use: () => button.click() };
}

test("only received bytes count, the two inks agree, and only done makes the next press open", () => {
  const { page, button, copy, root, share, counts, name, speaks } = example(false);
  let opened = 0;
  copy.root.addEventListener(events.open, () => opened++);
  assert.equal(name(), "Download");
  page.press("Tab");
  page.press("Enter");
  page.press("Enter", { repeat: true });
  page.press(" ", { repeat: true });
  copy.progress(1234);
  page.frames(100);
  assert.deepEqual([name(), counts(), share(), page.waiting()], ["Stop download", ["1.2 kB", "1.2 kB"], 0, 0]);
  copy.progress(1250, 5000);
  page.frames(5);
  const first = share();
  assert.ok(first > 0 && first < 0.25);
  copy.progress(2500, 5000);
  assert.equal(share(), first);
  assert.notEqual(counts()[0], "2.5 kB"); // the number follows the fill, it does not run ahead of it
  for (let frame = 0; frame < 100; frame++) {
    page.frames(1);
    assert.ok(share() >= first && share() <= 0.5);
  }
  assert.deepEqual([share(), speaks(), page.waiting()], [0.5, "Downloading.", 0]);
  assert.equal(counts()[0], "2.5 kB");
  const progress = root.querySelector("progress")!;
  assert.equal(progress.getAttribute("aria-valuetext"), "2.5 kB of 5 kB downloaded");
  assert.equal(button.getAttribute("aria-description"), null);
  copy.progress(5000, 5000);
  page.prefersReduced(true);
  assert.deepEqual([share(), name()], [1, "Stop download"]);
  copy.done();
  copy.fail();
  page.press(" ");
  assert.deepEqual([name(), speaks(), opened], ["Open", "Download complete.", 1]);
  copy.destroy();
  assert.ok(button.hasAttribute("disabled"));
  assert.equal(root.querySelectorAll(".xpui-download-button__fill").length, 0);
  assert.equal(name(), "Download");
  assert.equal(root.querySelector("progress"), null);
});

test("stop cancels one attempt, failure holds its place, and neither can take over a retry", () => {
  const { page, root, button, copy, name, speaks, share, error } = example();
  const runs: Download[] = [];
  let stops = 0;
  root.addEventListener(events.start, ((e: CustomEvent<Download>) => runs.push(e.detail)) as never);
  copy.root.addEventListener(events.stop, () => stops++);
  page.click(button, "touch");
  runs[0]!.progress(12, 16);
  page.frames(100);
  page.click(button);
  assert.deepEqual([runs[0]!.signal.aborted, stops, name(), speaks()], [true, 1, "Download 2.4 MB", "Download stopped."]);
  page.frames(4);
  assert.ok(share() > 0 && share() < 0.75);
  button.click();
  runs[0]!.done();
  runs[1]!.progress(8, 16);
  page.frames(90);
  runs[1]!.fail("Check your connection and try the download again.");
  mock.timers.tick(150);
  page.frames(10);
  assert.deepEqual([name(), error(), share()], ["Try again", speaks(), 0.5]);
  mock.timers.tick(200);
  page.frames(5);
  assert.ok(share() > 0 && share() < 0.5);
  button.click();
  page.prefersReduced(true);
  runs[1]!.done();
  copy.progress(123, 246);
  assert.deepEqual([name(), share()], ["Stop download", 0.5]);
  copy.fail();
  assert.deepEqual([name(), share()], ["Try again", 0]);
  button.click();
  copy.destroy();
  runs[3]!.done();
  mock.timers.tick(2000);
  page.frames(100);
  assert.deepEqual([runs[3]!.signal.aborted, speaks(), page.waiting()], [true, "", 0]);
});

test("real bytes update progress separately from the button and its spring", () => {
  const { root, button, copy, page } = example();
  const gauge = root.querySelector("progress")!;
  const values = () => ["value", "max", "aria-valuetext"].map((key) => gauge.getAttribute(key));
  const run = copy.start();
  run.progress(1200000, 2400000);
  const half = ["1200000", "2400000", "1.2 MB of 2.4 MB downloaded"];
  assert.deepEqual(values(), half);
  page.frames(45);
  assert.deepEqual(values(), half);
  assert.equal(button.getAttribute("aria-description"), null);
  run.progress(1300000);
  assert.deepEqual(values(), [null, null, "1.3 MB downloaded"]);
  copy.reset();
  copy.start();
  run.progress(1400000, 2400000);
  assert.deepEqual(values(), [null, null, null]);
  copy.fail();
  copy.start().progress(25, 100);
  copy.done();
  assert.deepEqual(values(), [null, null, null]);
  copy.destroy();
});

test("both examples stop cleanly and the page gets the same result as the demo", async () => {
  for (const known of [true, false]) await checkDemo(demoFor({ known }), () => example(known));
});
