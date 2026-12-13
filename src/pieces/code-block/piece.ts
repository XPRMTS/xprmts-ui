import { definePiece } from "../../core/index.ts";
import { codeBlockMarkup } from "./markup.ts";

const examples = {
  typescript: `function edition(no: number) {
  const title = "Night Swim";
  return \`\${title} · \${no}/25\`;
}

console.log(edition(7));`,
  shell: `title="Night Swim"
for no in 1 2 3; do
  printf '%s · %s/25\\n' "$title" "$no"
done`,
};

export const piece = definePiece({
  name: "code-block", title: "Code block", version: "1.0.0", linkVersion: 1,
  files: { css: "code-block.css", module: "code-block.ts" },
  uses: ["button", "copy-button"],
  params: [{
    kind: "enum", id: "language", label: "Language", group: "Content",
    description: "Show the TypeScript or shell example.",
    drives: { attr: "data-xpui-language" }, default: "typescript",
    options: [{ value: "typescript", label: "TypeScript" }, { value: "shell", label: "Shell" }],
  }],
  presets: [
    { id: "typescript", title: "TypeScript", values: {} },
    { id: "shell", title: "Shell", values: { language: "shell" } },
  ],
  markup: (root, { language }) => language === "shell"
    ? codeBlockMarkup(root, "Shell", examples.shell)
    : codeBlockMarkup(root, "TypeScript", examples.typescript),
});
