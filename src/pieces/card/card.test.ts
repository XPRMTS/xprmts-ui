import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { render } from "../../core/index.ts";
import { asRoot, FakeElement, openPage, type FakeDocument, type FakePage } from "../../../test/support/page.ts";
import { mount } from "./card.ts";
import { capLight, lightnessOf, linear } from "./light.ts";
import { piece } from "./piece.ts";

const isLit = (root: FakeElement): boolean => root.hasAttribute("data-xpui-lit");

class Card extends FakeElement {
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.setAttribute(name, "");
    else this.removeAttribute(name);
  }
}

/** The canvas behind the picture. `locked` is a picture that does not share its pixels. */
class Spill extends FakeElement {
  width = 0;
  height = 0;
  caught = Promise.withResolvers<void>();
  shown = true;
  locked = false;
  getContext(): object {
    return {
      drawImage() {},
      putImageData() {},
      getImageData: () => {
        if (this.locked) throw new DOMException("tainted", "SecurityError");
        return { data: new Uint8ClampedArray(this.width * this.height * 4) };
      },
    };
  }
  getAnimations(): object[] {
    return [{ finished: this.caught.promise }];
  }
  remove(): void {
    this.shown = false;
  }
}

let page: FakePage;
let card: Card;
let picture: FakeElement;
let spill: Spill;
beforeEach(() => {
  page = openPage();
  const own = page.html.ownerDocument as FakeDocument & { createElement?: () => Spill };
  spill = new Spill(own);
  own.createElement = () => spill;
  card = new Card(own, {}, page.html);
  picture = Object.assign(new FakeElement(own), { complete: true, naturalWidth: 1200, naturalHeight: 800, before() {} });
  card.children["img"] = picture;
});
const send = (type: string, pointerType = "mouse"): void => void card.dispatchEvent(Object.assign(new Event(type), { pointerType }));

test("pointing lights it, leaving puts it out", () => {
  mount(asRoot(card));
  send("pointerenter");
  assert.ok(isLit(card));
  send("pointerleave");
  assert.ok(!isLit(card));
});

test("a tap stays lit until the lamp has caught, and a scrolling finger puts it out at once", async () => {
  mount(asRoot(card));
  send("pointerenter", "touch");
  send("pointerleave", "touch");
  assert.ok(isLit(card));
  spill.caught.resolve();
  await new Promise(setImmediate);
  assert.ok(!isLit(card));
  send("pointerenter", "touch");
  send("pointercancel", "touch");
  assert.ok(!isLit(card));
});

test("the light keeps the shape of the picture, and waits for one that is still loading", () => {
  Object.assign(picture, { complete: false });
  mount(asRoot(card));
  assert.equal(spill.width, 0);
  picture.dispatchEvent(new Event("load"));
  assert.deepEqual([spill.width, spill.height], [24, 16]);
});

test("a picture that does not share its pixels falls back to the glow of the look", () => {
  spill.locked = true;
  mount(asRoot(card));
  assert.deepEqual([spill.width, spill.height], [1, 1]);
});

test("no pixel of the light is brighter than 0.6, and a darker one is left alone", () => {
  const data = new Uint8ClampedArray([255, 255, 255, 255, 240, 166, 58, 255, 20, 30, 90, 255, 0, 255, 120, 255]);
  capLight(data);
  for (let i = 0; i < data.length; i += 4) {
    assert.ok(lightnessOf([linear(data[i]!), linear(data[i + 1]!), linear(data[i + 2]!)]) <= 0.6, String(data.slice(i, i + 3)));
  }
  assert.deepEqual([...data.slice(8, 11)], [20, 30, 90]);
  assert.ok(data[4]! > data[5]! && data[5]! > data[6]!, "orange stays orange");
});

test("destroy takes the light away", () => {
  const copy = mount(asRoot(card));
  send("pointerenter");
  copy.destroy();
  assert.ok(!isLit(card) && !spill.shown);
  send("pointerenter");
  assert.ok(!isLit(card));
});

test("the whole card is one link, with the title as its name", () => {
  const markup = render(piece, {}, "html");
  assert.equal(markup.match(/<a\b/g)?.length, 1);
  assert.match(markup, /<h3[^>]*><a[^>]*>[^<]+<\/a><\/h3>/);
});
