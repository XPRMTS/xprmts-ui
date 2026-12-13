import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { mount } from "./button-group.ts";
import { acts, demo } from "./demo.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** Without the buttons' own light and press: those are tested at the button. */
function open(type: string, pressed: object) {
  const page = openPage();
  const root = Object.assign(page.add(), { querySelectorAll: () => [] });
  const target = Object.assign(page.add({}, root), pressed);
  return { page, copy: mount(asRoot(root)), look: () => "", use: () => void root.dispatchEvent(Object.defineProperty(new Event(type), "target", { value: target })) };
}

test("the lines people copy hear what was chosen, and which button was pressed", async () => {
  await checkDemo(demo, () => open("change", { value: "Week" }));
  await checkDemo(acts, () => open("click", { closest: () => ({ textContent: "Cut" }) }));
});
