import { definePiece } from "../../core/index.ts";
import { uploadTag, type UploadWords } from "./markup.ts";

const KINDS: Readonly<Record<string, Pick<UploadWords, "accept" | "hint">>> = {
  pictures: { accept: "image/*", hint: "Pictures, up to {max} MB" },
  documents: { accept: "image/*,.pdf", hint: "Pictures and PDFs, up to {max} MB" },
  any: { accept: "", hint: "Any file, up to {max} MB" },
};

export const piece = definePiece({
  name: "file-upload",
  title: "File upload",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "file-upload.css", module: "file-upload.ts" },
  uses: [],
  params: [
    {
      kind: "enum",
      id: "kinds",
      label: "Takes",
      group: "Content",
      description: "Which files it takes. Another kind is refused with a sentence, and nothing is added.",
      drives: { attr: "data-xpui-kinds" },
      default: "documents",
      options: [
        { value: "pictures", label: "Pictures" },
        { value: "documents", label: "Pictures and PDFs" },
        { value: "any", label: "Any file" },
      ],
    },
    {
      kind: "number",
      id: "maxMb",
      label: "Largest file in MB",
      group: "Content",
      description: "In MB. A larger file is refused with a sentence that says how large it may be.",
      drives: { attr: "data-xpui-max-mb" },
      default: 5,
      min: 1,
      max: 100,
      step: 1,
    },
    {
      kind: "bool",
      id: "multiple",
      label: "Several files",
      group: "Content",
      description: "More than one file at a time. Without it a new file takes the place of the one that was there.",
      drives: { attr: "data-xpui-multiple" },
      default: true,
    },
  ],
  presets: [
    { id: "documents", title: "Pictures and PDFs", values: {} },
    { id: "one", title: "One picture", values: { kinds: "pictures", multiple: false } },
  ],
  markup: (root, { kinds, maxMb, multiple }) => {
    const kind = KINDS[kinds]!;
    return uploadTag(root, { label: "Files", name: "files", multiple, accept: kind.accept ?? "", hint: (kind.hint ?? "").replace("{max}", String(maxMb)) });
  },
});
