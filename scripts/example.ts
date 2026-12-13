import { existsSync } from "node:fs";
import { render, type Piece } from "../src/core/index.ts";

const name = process.argv[2] ?? "toggle-button";
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || !existsSync(new URL(`../src/pieces/${name}/piece.ts`, import.meta.url))) {
  console.error("Choose a component folder from src/pieces. Try npm run example -- toggle-button");
  process.exit(1);
}

const { piece }: { piece: Piece } = await import(`../src/pieces/${name}/piece.ts`);
process.stdout.write(render(piece, {}, "html", { base: "dist/" }));
