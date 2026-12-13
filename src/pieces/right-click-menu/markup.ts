import { html, type Html } from "../../core/index.ts";
import { menuMarkup, type MenuItem } from "../menu/markup.ts";

export interface FileWords {
  readonly name: string;
  /** What the page is told with a choice: which file it was. */
  readonly value: string;
  /** Beside the name, quieter. */
  readonly kind: string;
}

export interface RightClickWords {
  readonly files: readonly FileWords[];
  /** What can be done with the file that was pressed. The menu's own choices: the one that deletes goes last. */
  readonly items: readonly MenuItem[];
  /** Under the files, for whoever does not know. */
  readonly hint: string;
}

export const FILES: readonly FileWords[] = [
  { name: "Brand guide.pdf", value: "brand-guide", kind: "PDF, 2.4 MB" },
  { name: "Moodboard.png", value: "moodboard", kind: "Image, 880 KB" },
  { name: "Invoice 0412.pdf", value: "invoice-0412", kind: "PDF, 96 KB" },
  { name: "Studio notes.txt", value: "studio-notes", kind: "Text, 4 KB" },
];

export const WORDS: RightClickWords = {
  files: FILES,
  items: [
    { label: "Rename", value: "rename", key: { press: "F2", shown: "F2" } },
    { label: "Duplicate", value: "duplicate" },
    { label: "Move to", value: "move" },
    { label: "Delete", value: "delete", key: { press: "Delete", shown: "Del" }, takesAway: true },
  ],
  hint: "Right-click a file, press and hold, or press Shift+F10 on it.",
};

/**
 * The files are plain list items that the keyboard reaches, and the menu is the library's own, with its opener folded to a
 * point that the script moves to the pointer. Without the script the browser's own menu is all there is.
 */
export function rightClickMarkup(root: Html, { files, items, hint }: RightClickWords = WORDS): Html {
  const rows = files.map(({ name, value, kind }) => html`<li class="xpui-right-click-menu__file" tabindex="0" aria-describedby="xpui-right-click-menu-hint" data-xpui-value="${value}"><span class="xpui-right-click-menu__name">${name}</span><span class="xpui-right-click-menu__kind">${kind}</span></li>`);
  const menu = menuMarkup({ label: "Options", name: "Options", items, id: "xpui-right-click-menu-list", className: "xpui-right-click-menu__menu" });
  return html`<div ${root}><div class="xpui-right-click-menu__files"><ul class="xpui-right-click-menu__list">${rows}</ul>${menu}</div><p class="xpui-right-click-menu__hint" id="xpui-right-click-menu-hint">${hint}</p></div>`;
}
