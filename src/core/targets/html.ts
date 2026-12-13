import { pieceFiles, sharedFiles } from "../built-files.ts";
import { attributes, html } from "../html.ts";
import { headProblems } from "../piece.ts";
import type { Target } from "../render.ts";
import { rootAttributes } from "../root.ts";

/** A plain page: the piece's head line, if it has one, then the links, then the markup with the tuned values on its root. */
export const htmlTarget: Target = {
  id: "html",
  title: "HTML",
  language: "html",
  render(piece, values, { base }) {
    const files = pieceFiles(piece.name);
    const inside = (piece.uses ?? []).map((name) => pieceFiles(name).css);
    const sheets = [sharedFiles.fonts, sharedFiles.tokens, ...inside, files.css];
    const links = sheets.map((path) => html`<link rel="stylesheet" href="${base + path}">\n`);
    const markup = piece.markup(attributes(rootAttributes(piece, values)), values);
    const page = html`${links}<script src="${base + files.classic}" defer></script>\n\n${markup}\n`.toString();
    if (piece.head === undefined) return page;
    // First, so that it runs before any stylesheet is read. It is code, not text, so `html` would escape it: it may hold no "<"
    // and no line break, which is all that could close the element or add a tag. `definePiece` checked it, and a piece made
    // another way is checked here.
    const problems = headProblems(piece.head);
    if (problems.length > 0) throw new TypeError(`piece "${piece.name}":\n  ${problems.join("\n  ")}`);
    return `<script>${piece.head}</script>\n${page}`;
  },
};
