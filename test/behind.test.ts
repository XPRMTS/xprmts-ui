import assert from "node:assert/strict";
import { test } from "node:test";
import { BEHIND_ATTRIBUTE, holdPage } from "../src/behaviours/behind.ts";
import { fakePage, type Item, type Page } from "../src/pieces/dialog/fake-page.ts";

const isHeld = (page: Page): string | null => page.document.querySelector("html")!.getAttribute(BEHIND_ATTRIBUTE);
const widthOf = (page: Page, width: number): void => void Object.defineProperty(page.document.querySelector("html")!, "clientWidth", { get: () => width, configurable: true });

function over(page: Page, hold = holdPage): { panel: Item; letGo: () => void } {
  const [panel] = page.read("<dialog><button>Close</button></dialog>") as [Item];
  page.body.append(panel);
  const letGo = hold(panel as unknown as HTMLDialogElement);
  panel.showModal();
  return { panel, letGo };
}

test("the page stands still while it is held, and keeps the room of its scrollbar only where it has one", () => {
  const page = fakePage();
  const first = over(page);
  assert.equal(isHeld(page), "");
  first.letGo();
  assert.equal(isHeld(page), null);
  widthOf(page, 985);
  const second = over(page);
  assert.equal(isHeld(page), "gutter");
  second.letGo();
  second.letGo();
  assert.equal(isHeld(page), null);
});

test("two over one page, also from two scripts: it is free once the last one is gone, whichever that is", async () => {
  const other = (await import(new URL("../src/behaviours/behind.ts?other", import.meta.url).href)) as { holdPage: typeof holdPage };
  for (const order of [[0, 1], [1, 0]] as const) {
    const page = fakePage();
    widthOf(page, 985);
    const both = [over(page), over(page, other.holdPage)] as const;
    both[order[0]].letGo();
    assert.equal(isHeld(page), "gutter");
    both[order[1]].letGo();
    assert.equal(isHeld(page), null);
  }
});

test("closed by the page itself, or taken away with what is around it, it lets go by itself", async () => {
  const closed = fakePage();
  over(closed).panel.close();
  await Promise.resolve();
  assert.equal(isHeld(closed), null);
  const taken = fakePage();
  const { panel } = over(taken);
  taken.body.append(...(taken.read("<p>Something else</p>") as Item[]));
  await Promise.resolve();
  assert.equal(isHeld(taken), "", "not for what changes behind it");
  panel.remove();
  await Promise.resolve();
  assert.equal(isHeld(taken), null);
});
