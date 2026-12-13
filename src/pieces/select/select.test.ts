import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot, openPage } from "../../../test/support/page.ts";
import { render } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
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

test("small and without a label to see are said on the root, and nothing inside is another", () => {
  const inside = (values: Parameters<typeof render>[1]): string => render(piece, values, "html").replace(/<div class="xpui-select"[^>]*>/, "");
  assert.match(render(piece, { size: "small", label: "hidden" }, "html"), /<div class="xpui-select"[^>]* data-xpui-size="small" data-xpui-label="hidden"/);
  assert.equal(inside({ size: "small", label: "hidden" }), inside({}));
  assert.match(inside({ label: "hidden" }), /<label class="xpui-form-field__label" for="xpui-select-size">Paper size<\/label>/);
});
