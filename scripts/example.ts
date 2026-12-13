import { existsSync } from "node:fs";
import { render, type Piece } from "../src/core/index.ts";

const args = process.argv.slice(2);
const name = args.find((arg) => arg !== "--page") ?? "toggle-button";
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || !existsSync(new URL(`../src/pieces/${name}/piece.ts`, import.meta.url))) {
  console.error("Choose a component folder from src/pieces. Try npm run example -- toggle-button");
  process.exit(1);
}

const { piece }: { piece: Piece } = await import(`../src/pieces/${name}/piece.ts`);
const snippet = render(piece, {}, "html", { base: "dist/" });
if (args.includes("--page")) {
  process.stdout.write(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} · XPRMTS UI</title>
</head>
<body>
${snippet}
</body>
</html>
`);
} else {
  process.stdout.write(snippet);
}
