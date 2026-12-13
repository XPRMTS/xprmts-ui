import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { demo } from "./demo.ts";
import { mount } from "./select.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

test("the lines people copy hear what was chosen", async () => {
  await checkDemo(demo, () => {
    const page = openPage();
    const field = page.add();
    const control = Object.assign(page.add({}, field), { value: "A4", form: null });
    Object.assign(field.children, { ".xpui-form-field__control": control, ".xpui-form-field__says": page.add({}, field) });
    Object.assign(field.ownerDocument, { addEventListener() {} });
    const root = Object.assign(page.add(), { querySelectorAll: () => [field] });
    return { page, copy: mount(asRoot(root)), look: () => control.getAttribute("aria-invalid"), use: () => void root.dispatchEvent(Object.defineProperty(new Event("change"), "target", { value: control })) };
  });
});
