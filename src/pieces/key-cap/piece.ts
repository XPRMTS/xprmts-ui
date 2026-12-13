import { definePiece, html } from "../../core/index.ts";
import { keyCaps } from "./markup.ts";

const shown: Readonly<Record<string, readonly string[]>> = { one: ["Esc"], two: ["Ctrl", "K"], three: ["Ctrl", "Shift", "P"] };

export const piece = definePiece({
  name: "key-cap",
  title: "Key cap",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "key-cap.css", module: "key-cap.ts" },
  params: [
    {
      kind: "enum",
      id: "keys",
      label: "Keys",
      group: "Shape",
      description: "One key, or several that are pressed together.",
      drives: { attr: "data-xpui-keys" },
      default: "two",
      options: [
        { value: "one", label: "One" },
        { value: "two", label: "Two" },
        { value: "three", label: "Three" },
      ],
    },
  ],
  presets: [
    { id: "one", title: "One key", values: { keys: "one" } },
    { id: "three", title: "Three keys", values: { keys: "three" } },
  ],
  markup: (root, { keys }) => html`<kbd ${root}>${keyCaps(shown[String(keys)]!)}</kbd>`,
});
