import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { mount } from "./scroll-area.ts";

function open(wide = false, direction = "ltr") {
  const page = openPage();
  const root = page.add();
  const view = root.children[".xpui-scroll-area__view"] = Object.assign(page.add({}, root), {
    scrollTop: 0, scrollLeft: 0, clientWidth: 256, clientHeight: 200,
    scrollWidth: wide ? 640 : 256, scrollHeight: wide ? 200 : 500,
  });
  view.children[".xpui-scroll-area__content"] = page.add({}, view);
  let resize: (() => void) | undefined;
  Object.assign(root.ownerDocument.defaultView!, {
    getComputedStyle: () => ({ direction }),
    ResizeObserver: class {
      constructor(callback: () => void) { resize = callback; }
      observe() {}
      disconnect() { resize = undefined; }
    },
  });
  const copy = mount(asRoot(root));
  return { page, root, view, copy, resize: () => resize?.(), look: () => root.getAttribute("data-xpui-more") };
}

test("the light follows the reader, disappears when everything fits and stops on destroy", () => {
  const { root, view, copy, look, resize } = open();
  assert.equal(look(), "bottom");
  view.scrollTop = 140;
  view.dispatchEvent(new Event("scroll"));
  assert.equal(look(), "top bottom");
  view.scrollTop = 299.75;
  view.dispatchEvent(new Event("scroll"));
  assert.equal(look(), "top");
  view.clientHeight = view.scrollHeight;
  view.scrollTop = 0;
  resize();
  assert.equal(look(), "");
  copy.destroy();
  view.scrollHeight += 100;
  resize();
  view.dispatchEvent(new Event("scroll"));
  assert.equal(look(), null);
  mount(asRoot(root));
  assert.equal(look(), "bottom");
});

test("the table lights the physical edges in both reading directions", () => {
  for (const rtl of [false, true]) {
    const { view, look } = open(true, rtl ? "rtl" : "ltr");
    assert.equal(look(), rtl ? "left" : "right");
    view.scrollLeft = rtl ? -200 : 200;
    view.dispatchEvent(new Event("scroll"));
    assert.equal(look(), "left right");
    view.scrollLeft = rtl ? -384 : 384;
    view.dispatchEvent(new Event("scroll"));
    assert.equal(look(), rtl ? "right" : "left");
  }
});

test("both demos export a named keyboard stop and the classic script", async () => {
  for (const wide of [false, true]) {
    const page = render(piece, { wide }, "html");
    assert.match(page, /role="region" aria-label="[^"]+" tabindex="0"/);
    assert.match(page, /xpui-scroll-area-classic\.js" defer/);
    assert.match(page, wide ? /<table / : /<ol /);
    await checkDemo(demo, () => open(wide));
  }
});
