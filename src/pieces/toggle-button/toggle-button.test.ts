import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { checkDemo } from "../../../test/support/demo.ts";
import { asRoot } from "../../../test/support/page.ts";
import { fakePage } from "../../../test/support/panels.ts";
import { attributes, normalizeValues, rootAttributes } from "../../core/index.ts";
import { demo } from "./demo.ts";
import { piece } from "./piece.ts";
import { mount } from "./toggle-button.ts";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

function open(single = false) {
  const page = fakePage();
  const values = normalizeValues(piece, { single });
  const root = page.read(String(piece.markup(attributes(rootAttributes(piece, values)), values)))[0]!;
  page.body.append(root);
  const keys = root.querySelectorAll("button");
  const look = () => keys.map((key) => key.getAttribute("aria-pressed"));
  return { page, root: asRoot(root), keys, look, use: () => page.click(keys[0]!) };
}

test("the copied lines hear the new setting", () => checkDemo(demo, () => {
  const editor = open();
  return { ...editor, copy: mount(editor.root) };
}));

test("mouse, finger and keys toggle independently and a held key changes nothing", () => {
  const { page, root, keys, look, use } = open();
  mount(root);
  const changes: string[] = [];
  root.addEventListener("change", ({ target }) => changes.push((target as HTMLButtonElement).value));
  use();
  page.click(keys[1]!, "touch");
  page.press("Tab");
  page.press("Enter");
  page.press("Enter", { repeat: true });
  assert.deepEqual(look(), ["true", "true", "true"]);
  page.press(" ");
  assert.deepEqual(look(), ["true", "true", "false"]);
  assert.deepEqual(changes, ["Bold", "Italic", "Mute", "Mute"]);
});

test("the page sets the starting state and can refuse a change, even after remount", () => {
  const { root, keys, look, use } = open(true);
  assert.deepEqual(keys.map((key) => key.value), ["Mute"]);
  keys[0]!.setAttribute("aria-pressed", "true");
  const copy = mount(root);
  keys[0]!.setAttribute("disabled", "");
  use();
  assert.equal(look()[0], "true");
  keys[0]!.removeAttribute("disabled");
  use();
  assert.equal(look()[0], "false");
  copy.destroy();
  assert.equal(look()[0], "true");
  mount(root);
  root.addEventListener("change", () => keys[0]!.setAttribute("aria-pressed", "true"));
  use();
  assert.equal(look()[0], "true");
});
