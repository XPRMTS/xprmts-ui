import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, normalizeValues } from "../../core/index.ts";
import { rootAttributes } from "../../core/root.ts";
import { LEAVE, mount, SEND, type Letter } from "./contact-form-section.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout", "Date"], now: new Date(2026, 11, 12, 14, 5) }));
afterEach(() => mock.timers.reset());

const FILLED = { subject: "The blue one", message: "Could I see the back?\nThank you.", email: "mara@example.com", name: "Mara Lind" };

function open(values: Partial<typeof FILLED> = FILLED, scale = 1) {
  const page = fakePage();
  const { left, top, width, height } = { left: 0, top: 0, width: 600, height: 588 };
  // no layout here: where the caret stands is checked in a real browser
  Object.assign(page.document, { createRange: () => ({ setStart() {}, setEnd() {}, getClientRects: () => [{ left, top, bottom: 20 }] }) });
  const all = normalizeValues(piece, {});
  const [root] = page.read(piece.markup(attributes(rootAttributes(piece, all)), all as never).toString()) as [Item];
  page.body.append(root);
  const form = root.querySelector("form")!;
  form.box = { left, top, width, height };
  // one thing to a third, as the sheet lays them out: subject, message, then address, name and Send
  const rows = [[0, 196], [196, 196], [392, 70], [462, 70], [532, 56]] as const;
  for (const [i, row] of (form.children as unknown as Item[]).filter((one) => !one.className.includes("__light")).entries()) row.box = { left, top: rows[i]![0], width, height: rows[i]![1] };
  // a page that scales what is around the piece: the screen sees other pixels than the stylesheet counts in
  for (const one of [form, ...(form.children as unknown as Item[])]) {
    const own = one.getBoundingClientRect.bind(one) as () => DOMRect;
    if (scale !== 1) one.getBoundingClientRect = () => { const b = own(); return { left: b.left * scale, top: b.top * scale, width: b.width * scale, height: b.height * scale, right: (b.left + b.width) * scale, bottom: (b.top + b.height) * scale, x: b.left * scale, y: b.top * scale }; };
  }
  const field = (name: keyof typeof FILLED) => Object.assign(form.querySelector(`[name="${name}"]`)!, { form, value: values[name] ?? "", scrollLeft: 0 });
  const fields = { subject: field("subject"), message: field("message"), email: field("email"), name: field("name") };
  const part = (name: string) => root.querySelector(`.xpui-contact-form-section__${name}`)!;
  const submit = () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  Object.assign(form, { requestSubmit: submit });
  const copy = mount(asRoot(root));
  const pass = async (ms: number) => {
    for (let at = 0; at < ms; at += 20) {
      mock.timers.tick(20);
      page.frames(1, 20);
      await new Promise(setImmediate);
    }
  };
  return {
    page, root, form, copy, fields, part, submit, pass,
    send: part("send"), receipt: part("receipt"),
    state: () => root.getAttribute("data-xpui-state"),
    values: () => Object.fromEntries(Object.entries(fields).map(([name, { value }]) => [name, value])),
    wrong: () => Object.entries(fields).filter(([, one]) => one.getAttribute("aria-invalid") === "true").map(([name]) => name),
    turns: () => [0, 2].map((i) => root.querySelectorAll(".xpui-contact-form-section__third")[i]!.getAttribute("data-xpui-side")),
  };
}

test("every line has a real label, a name and what a browser needs to fill it in", () => {
  const { form, fields } = open();
  assert.deepEqual(Object.values(fields).map((one) => form.querySelector(`label[for="${one.id}"]`)!.textContent), ["Subject", "Write your letter", "Write back to your email address", "Your name"]);
  assert.deepEqual([fields.email, fields.name].map((one) => one.getAttribute("autocomplete")), ["email", "name"]);
});

test("the letter folds and becomes the envelope, and only a message that has arrived gets the stamp", async () => {
  const { page, copy, root, form, part, submit, pass, receipt, state, values, turns } = open();
  const answer = Promise.withResolvers<void>();
  const taken: Letter[] = [];
  copy.root.addEventListener(SEND, () => void copy.send((letter) => (taken.push(letter), answer.promise)));
  assert.equal(submit(), false);
  assert.equal(submit(), false);
  assert.deepEqual(taken, [FILLED]);
  assert.ok(form.hasAttribute("inert") && root.hasAttribute("data-xpui-folded"));
  assert.ok(page.active === receipt);
  // each third carries only the lines that lie on it, so no copy reaches past its own third
  const faces = [...root.querySelectorAll(".xpui-contact-form-section__third")].map((third) => third.querySelector(".xpui-contact-form-section__front")!);
  assert.deepEqual(faces.map((face) => [...face.querySelectorAll("textarea, input, button")].map((one) => one.className.split(" ")[0])), [
    ["xpui-contact-form-section__input"], ["xpui-contact-form-section__input"], ["xpui-contact-form-section__input", "xpui-contact-form-section__input", "xpui-contact-form-section__send"],
  ]);
  assert.deepEqual(faces.map((face) => [...face.querySelectorAll("textarea, input")].map((one) => one.value)), [["The blue one"], [FILLED.message], [FILLED.email, FILLED.name]]);
  assert.equal(faces.flatMap((face) => [...face.querySelectorAll("[id], [name], [for]")]).length, 0);
  await pass(3000);
  assert.deepEqual([turns(), state(), part("to").textContent, receipt.textContent], [["back", "back"], "sending", "The blue one", "Sending your letter"]);
  assert.equal(page.waiting(), 0);
  assert.ok(part("another").hasAttribute("inert"));
  answer.resolve();
  // Write another comes out from under the envelope: its cut lies on the envelope's lower edge (a pixel above the foot's crease)
  const post = part("post") as unknown as HTMLElement, another = part("another") as unknown as HTMLElement;
  assert.equal(post.style.getPropertyValue("grid-template-rows"), "195px auto");
  await pass(60);
  const [under, cut] = [another.style.getPropertyValue("translate"), another.style.getPropertyValue("clip-path")].map((value) => Math.abs(parseFloat(value.match(/-?[\d.]+px/g)!.at(-1)!)));
  assert.ok(under! > 0 && under === cut, `pushed up ${under}, cut ${cut}`);
  await pass(1440);
  assert.deepEqual([state(), receipt.textContent, part("time").textContent].map((text) => text!.replace(/\s/g, " ")), ["sent", "Sent at 2:05 PM", "2:05 PM"]);
  part("another").querySelector("button")!.click();
  assert.ok(page.active === form.querySelector('[name="subject"]'));
  await pass(3000);
  assert.deepEqual(values(), { ...FILLED, subject: "", message: "" });
  assert.deepEqual([turns(), state(), root.hasAttribute("data-xpui-folded"), page.waiting()], [["front", "front"], null, false, 0]);
});

for (const scale of [0.75, 1.25]) test(`in a page scaled ${scale} times every line goes onto its own third, where and as large as it lies`, () => {
  const { copy, root, submit } = open(FILLED, scale);
  copy.root.addEventListener(SEND, () => void copy.send(() => new Promise(() => {})));
  submit();
  const faces = [...root.querySelectorAll(".xpui-contact-form-section__third")].map((third) => [...third.querySelector(".xpui-contact-form-section__front")!.querySelectorAll(".xpui-contact-form-section__line, .xpui-contact-form-section__send")]);
  const where = faces.map((face) => face.map((row) => ["top", "height", "width"].map((name) => (row as unknown as HTMLElement).style.getPropertyValue(name)).join(" ")));
  // in the sheet's own pixels: the middle's box begins UNDER (2 px) above the first crease
  assert.deepEqual(where, [["0px 196px 600px"], ["2px 196px 600px"], ["0px 70px 600px", "70px 70px 600px", "140px 56px 600px"]]);
});

test("if it fails, the letter opens and everything is still in it, also halfway", async () => {
  for (const after of [0, 300, 2500]) {
    const { page, copy, root, submit, pass, send, state, values, turns, fields, part } = open();
    const answer = Promise.withResolvers<void>();
    copy.root.addEventListener(SEND, () => void copy.send(() => answer.promise));
    submit();
    await pass(after);
    answer.reject(new Error());
    await pass(20);
    assert.ok(page.active === send, `after ${after}`);
    assert.deepEqual([state(), part("plain").getAttribute("aria-hidden")], ["failed", "true"]);
    await pass(3000);
    assert.deepEqual([turns(), values(), root.hasAttribute("data-xpui-folded"), page.waiting()], [["front", "front"], FILLED, false, 0]);
    fields.message.dispatchEvent(new Event("input", { bubbles: true }));
    assert.equal(state(), null);
  }
});

test("Escape takes it back on its way, and a late answer changes nothing", async () => {
  const { page, copy, submit, pass, state, values, turns } = open();
  const answer = Promise.withResolvers<void>();
  let stop: AbortSignal | undefined;
  copy.root.addEventListener(SEND, () => void copy.send((_, signal) => ((stop = signal), answer.promise)));
  submit();
  await pass(400);
  page.press("Escape");
  assert.ok(stop!.aborted);
  answer.resolve();
  await pass(3000);
  assert.deepEqual([state(), turns(), values()], [null, ["front", "front"], FILLED]);
});

test("what is missing is said on its own line, the first one gets the focus, and writing takes it back", () => {
  const { page, submit, wrong, fields, copy } = open({ email: "mara@" });
  let sent = 0;
  copy.root.addEventListener(SEND, () => sent++);
  assert.equal(submit(), false);
  assert.deepEqual([sent, wrong()], [0, ["message", "email", "name"]]);
  assert.ok(page.active === fields.message);
  for (const one of [fields.message, fields.email, fields.name]) assert.ok(page.document.getElementById(one.getAttribute("aria-describedby")!)!.textContent);
  fields.email.value = "mara@example.com";
  fields.email.dispatchEvent(new Event("input", { bubbles: true }));
  assert.deepEqual(wrong(), ["message", "name"]);
});

test("Enter goes on to the next line and never sends, with Control it does", () => {
  const { page, copy, fields, send } = open();
  let sent = 0;
  copy.root.addEventListener(SEND, () => (sent++, copy.send(async () => {})));
  const goes = (from: Item, key = "Enter", more = {}) => {
    from.focus();
    page.press(key, more);
    return page.active;
  };
  assert.ok(goes(fields.subject) === fields.message);
  assert.ok(goes(fields.message) === fields.message);
  assert.ok(goes(fields.email) === fields.name);
  assert.ok(goes(fields.name) === send);
  assert.equal(sent, 0);
  goes(fields.message, "Enter", { ctrlKey: true });
  assert.equal(sent, 1);
});

test("with less movement it is shut and open at once. Taken down, nothing of it is left", async () => {
  const { page, copy, root, turns, part } = open();
  page.prefersReduced(true);
  const sending = copy.send(async () => {});
  assert.deepEqual([turns(), page.waiting()], [["back", "back"], 0]);
  await sending;
  copy.destroy();
  assert.deepEqual([root.hasAttribute("data-xpui-folded"), root.getAttribute("data-xpui-state"), part("front").textContent, page.watching.size], [false, null, "", 0]);
});

test("an unsent letter says so when the page is left, a sent one does not", async () => {
  const { page, copy, pass } = open();
  let left = 0;
  copy.root.addEventListener(LEAVE, () => left++);
  page.window.dispatchEvent(new Event("pagehide"));
  await copy.send(async () => {});
  await pass(20);
  page.window.dispatchEvent(new Event("pagehide"));
  assert.equal(left, 1);
});

test("the demo and the copied lines give the same answer and both endings can be stopped", async () => {
  await checkDemo(demo, () => {
    const { page, copy, submit, state, values, turns, receipt, part, root } = open();
    return {
      page, copy, use: submit, speaks: () => (state() === "failed" ? part("send").querySelector(".xpui-contact-form-section__wrong")!.textContent : state() ? receipt.textContent : ""),
      look: () => [state(), values(), turns(), root.hasAttribute("data-xpui-folded"), ["form", "post", "another"].map((name) => part(name).hasAttribute("inert")), state() ? receipt.textContent : ""],
    };
  });
});
