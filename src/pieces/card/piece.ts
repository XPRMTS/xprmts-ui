import { definePiece } from "../../core/index.ts";
import { cardTag } from "./markup.ts";
import { recipe, ride, room, way } from "./samples.ts";

export const piece = definePiece({
  name: "card",
  title: "Card",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "card.css", module: "card.ts" },
  uses: ["button", "copy-button"],
  params: [
    {
      kind: "enum",
      id: "kind",
      label: "Kind",
      group: "Content",
      description: "With actions, as a whole a link, or only to read. A card that is a link never has a button in it.",
      drives: { attr: "data-xpui-kind" },
      default: "actions",
      options: [
        { value: "actions", label: "With actions" },
        { value: "link", label: "A link" },
        { value: "read", label: "To read" },
      ],
    },
    {
      kind: "bool",
      id: "second",
      label: "Second action",
      group: "Content",
      description: "A quiet one beside the main one.",
      drives: { attr: "data-xpui-second" },
      default: true,
    },
    {
      kind: "bool",
      id: "picture",
      label: "Picture",
      group: "Content",
      description: "One line with stops. In use it is pulled straight, and the stops can be read.",
      drives: { attr: "data-xpui-picture" },
      default: true,
    },
    {
      kind: "enum",
      id: "state",
      label: "State",
      group: "State",
      description: "How it stands when the page opens. What someone has kept stays so.",
      drives: { attr: "data-xpui-state" },
      default: "ready",
      options: [
        { value: "ready", label: "As new" },
        { value: "kept", label: "Kept" },
      ],
    },
  ],
  presets: [
    { id: "two", title: "Two actions", values: {} },
    { id: "one", title: "One action", values: { second: false } },
    { id: "link", title: "A link", values: { kind: "link" } },
    { id: "read", title: "To read", values: { kind: "read" } },
    { id: "kept", title: "Kept", values: { state: "kept" } },
  ],
  markup: (root, { kind, second, picture, state }) => {
    const { picture: line, ...card } = kind === "link" ? recipe : kind === "read" ? way : second ? ride : room;
    return cardTag(root, { ...card, ...(picture && { picture: line }), ...(state === "kept" && { isKept: true }) });
  },
});
