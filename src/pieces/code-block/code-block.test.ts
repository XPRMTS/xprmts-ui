import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage, type Item } from "../../../test/support/panels.ts";
import { attributes, render } from "../../core/index.ts";
import { mount } from "./code-block.ts";
import { demo } from "./demo.ts";
import { codeBlockMarkup } from "./markup.ts";
import { piece } from "./piece.ts";

function open(markup = render(piece, {}, "html")) {
  const page = fakePage();
  page.body.append(...page.read(markup));
  const root = page.body.querySelector(".xpui-code-block")!;
  const copy = mount(asRoot(root), { motion: "reduced" });
  const code = root.querySelector("code")!;
  const button = root.querySelector("button")!;
  return { page, root, copy, code, button, look: () => root.outer };
}

test("both examples copy the listing and leave its numbers behind", async () => {
  for (const { values } of piece.presets!) {
    const { page, copy, code, button } = open(render(piece, values, "html"));
    button.focus();
    page.press("Enter", { repeat: true });
    assert.equal(page.clipboard.text, "");
    page.press("Enter");
    await new Promise(setImmediate);
    assert.match(code.textContent, values.language === "shell" ? /^title=/ : /^function edition/);
    assert.equal(page.clipboard.text, code.textContent);
    assert.equal(button.getAttribute("data-xpui-state"), "done");
    copy.destroy();
  }
});

test("a refusal selects just the source, including markup, tabs and blank lines", async () => {
  const source = 'const tag = "<b>&";\n\n\treturn tag;\n';
  const { page, root, code, copy } = open(String(codeBlockMarkup(attributes({ class: "xpui-code-block" }), "TypeScript", source)));
  let selected: Item | undefined;
  Object.assign(page.window, { getSelection: () => ({ selectAllChildren: (item: Item) => { selected = item; } }) });
  page.clipboard.refuses = true;
  await copy.copy();
  assert.ok(selected === code);
  assert.equal(code.textContent, source);
  assert.equal(root.querySelector(".xpui-code-block__margin")?.getAttribute("data-xpui-lines"), "1\n2\n3\n4");
  copy.destroy();
});

test("the demo waits for a press and can be mounted again", async () => {
  await checkDemo(demo, open);
  const { page, copy, code, button } = open();
  copy.destroy();
  page.click(button);
  assert.equal(page.clipboard.text, "");
  const again = mount(copy.root, { motion: "reduced" });
  page.click(button, "touch");
  await new Promise(setImmediate);
  assert.equal(page.clipboard.text, code.textContent);
  again.destroy();
});
