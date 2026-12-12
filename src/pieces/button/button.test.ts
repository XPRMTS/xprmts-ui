import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { attributes } from "../../core/index.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { mount } from "./button.ts";
import { buttonMarkup, buttonTag } from "./markup.ts";

/** A button 200 by 40 at 100, 50, and the patches of heat put into it. */
class Button extends FakeElement {
  readonly heats: Heat[] = [];
  disabled = false;
  matches(): boolean {
    return this.disabled;
  }
  getBoundingClientRect(): object {
    return { left: 100, top: 50, width: 200, height: 40 };
  }
  append(heat: Heat): void {
    heat.remove = () => void this.heats.splice(this.heats.indexOf(heat), 1);
    this.heats.push(heat);
  }
  querySelectorAll(): Heat[] {
    return [...this.heats];
  }
}
class Heat extends FakeElement {
  offsetWidth = 0;
  cooled = Promise.withResolvers<void>();
  remove = (): void => {};
  getAnimations(): object[] {
    return [{ finished: this.cooled.promise }];
  }
  get at(): number[] {
    return ["x", "y"].map((name) => parseFloat(this.style.properties.get(`--xpui-button-${name}`)!));
  }
}

let page: FakePage;
let button: Button;
beforeEach(() => {
  page = openPage();
  const own = page.html.ownerDocument as FakeDocument & { createElement?: () => Heat };
  own.createElement = () => new Heat(own);
  button = new Button(own, {}, page.html);
});

const send = (type: string, more: object = {}): Event => {
  const event = Object.assign(new Event(type, { cancelable: true }), more);
  button.dispatchEvent(event);
  return event;
};
const press = (clientX: number, clientY: number): Event => send("pointerdown", { isPrimary: true, button: 0, clientX, clientY });

test("it warms from the point that was touched, and reaches past the far corner", () => {
  mount(asRoot(button));
  press(120, 60);
  const [heat] = button.heats;
  assert.deepEqual(heat!.at, [20, 10]);
  const reach = parseFloat(heat!.style.properties.get("--xpui-button-reach")!) / 2;
  assert.ok(reach > Math.hypot(180, 30));
  assert.ok(heat!.hasAttribute("data-xpui-warm"));
});

test("Enter and Space warm it from the middle, once however long they are held", () => {
  mount(asRoot(button));
  for (const key of ["Enter", " "]) {
    send("keydown", { key, repeat: false });
    send("keydown", { key, repeat: true });
    assert.deepEqual(button.heats.at(-1)!.at, [100, 20]);
    send("keyup", { key });
  }
  send("keydown", { key: "a", repeat: false });
  assert.equal(button.heats.length, 2);
});

test("letting go in any way cools it, and a cold patch is taken out", async () => {
  mount(asRoot(button));
  for (const end of ["pointerup", "pointercancel", "pointerleave", "blur"]) {
    press(120, 60);
    const heat = button.heats[0]!;
    send(end);
    assert.ok(!heat.hasAttribute("data-xpui-warm"), end);
    assert.equal(button.heats.length, 1);
    heat.cooled.resolve();
    await new Promise(setImmediate);
    assert.equal(button.heats.length, 0);
  }
});

test("a second press leaves the first one cooling where it was", () => {
  mount(asRoot(button));
  press(120, 60);
  send("pointerup");
  press(280, 60);
  assert.deepEqual(button.heats.map(({ at }) => at[0]), [20, 180]);
  assert.deepEqual(button.heats.map((heat) => heat.hasAttribute("data-xpui-warm")), [false, true]);
});

test("a working button takes no press, and one that is done takes them again", () => {
  const { setWorking } = mount(asRoot(button));
  let clicks = 0;
  button.addEventListener("click", () => clicks++);
  setWorking(true);
  press(120, 60);
  assert.ok(send("click").defaultPrevented);
  assert.deepEqual([clicks, button.heats.length, button.getAttribute("aria-busy"), button.getAttribute("aria-disabled")], [0, 0, "true", "true"]);
  setWorking(false);
  assert.ok(!send("click").defaultPrevented);
  assert.deepEqual([clicks, button.hasAttribute("aria-busy"), button.hasAttribute("aria-disabled")], [1, false, false]);
});

test("a disabled button, a second finger and the right mouse button stay cold", () => {
  mount(asRoot(button));
  send("pointerdown", { isPrimary: false, button: 0 });
  send("pointerdown", { isPrimary: true, button: 2 });
  button.disabled = true;
  press(120, 60);
  assert.equal(button.heats.length, 0);
});

test("destroy takes the heat out and stops listening", () => {
  const copy = mount(asRoot(button));
  press(120, 60);
  copy.destroy();
  press(120, 60);
  assert.equal(button.heats.length, 0);
});

test("a button for another piece has no mount hook, and takes its own attributes", () => {
  const contained = buttonMarkup({ label: "Close", kind: "bare", className: "xpui-dialog__close", extra: { "aria-controls": "a" } }).toString();
  assert.ok(!/data-xpui="/.test(contained));
  assert.match(contained, /^<button class="xpui-button xpui-dialog__close" data-xpui-kind="bare" type="button" aria-controls="a">/);
  assert.match(buttonTag(attributes({}), { label: "a < b", state: "disabled" }).toString(), / disabled="".*a &lt; b/);
});
