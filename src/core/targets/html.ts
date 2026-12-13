import { pieceFiles, sharedFiles } from "../built-files.ts";
import { attributes, html } from "../html.ts";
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
    // First, so that it runs before any stylesheet is read. It is code, not text, so `html` would escape it: the piece's
    // definition has already refused a "<" and a line break, which is all that could close the element or add a tag.
    return piece.head === undefined ? page : `<script>${piece.head}</script>\n${page}`;
  },
};
