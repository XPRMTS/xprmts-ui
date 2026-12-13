import { definePiece, html } from "../../core/index.ts";
import { avatarBlock, avatarWords, type Person } from "./markup.ts";

/** Plain drawn shapes: a head and shoulders on one colour. They end inside it, so that the outline is of one colour all round. */
const drawn = (ground: string, ink: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="${ground}" d="M0 0h64v64H0z"/><path fill="${ink}" d="M32 12a10 10 0 0 1 0 20a10 10 0 0 1 0-20zM15 46c0-6 7.4-10.5 17-10.5s17 4.5 17 10.5c0 4.8-7.4 7.5-17 7.5s-17-2.7-17-7.5z"/></svg>`)}`;

/** Invented names, of nobody who is known by one. */
const people: readonly Person[] = [
  { name: "Ada Lunmoor", letters: "AL", picture: drawn("#c9d3ea", "#33415f"), state: "online" },
  { name: "Suna Kelbry", letters: "SK", state: "busy" },
  { name: "Mira Tolvane", letters: "MT", picture: drawn("#e6d3c4", "#6d4632"), state: "away" },
  { name: "Jori Oakfen", letters: "JO", state: "offline" },
  { name: "Rena Elmvik", letters: "RE" },
  { name: "Tova Birkell", letters: "TB" },
  { name: "Nela Wrenby", letters: "NW" },
];
const counts: Readonly<Record<string, number>> = { one: 1, two: 2, three: 3, four: 4, more: 7 };

export const piece = definePiece({
  name: "avatar",
  title: "Avatar",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "avatar.css", module: "avatar.ts" },
  uses: ["status-light"],
  params: [
    {
      kind: "enum",
      id: "shows",
      label: "Shows",
      group: "People",
      description: "One person, or several in a stack. A press opens the stack, and everyone stands there with a name.",
      drives: { attr: "data-xpui-shows" },
      default: "named",
      options: [
        { value: "named", label: "One, with a name" },
        { value: "one", label: "One" },
        { value: "two", label: "Two" },
        { value: "three", label: "Three" },
        { value: "four", label: "Four" },
        { value: "more", label: "Seven" },
      ],
    },
    {
      kind: "enum",
      id: "size",
      label: "Size",
      group: "Shape",
      description: "Normal in a list, large at the top of a page.",
      drives: { attr: "data-xpui-size" },
      default: "normal",
      options: [
        { value: "normal", label: "Normal" },
        { value: "large", label: "Large" },
      ],
    },
  ],
  presets: [
    { id: "four", title: "Four people", values: { shows: "four" } },
    { id: "more", title: "Seven people", values: { shows: "more" } },
  ],
  markup: (root, { shows }) =>
    shows === "named"
      ? html`<span ${root}>${avatarBlock(people.slice(0, 1), true)}${avatarWords("Ada Lunmoor", "online")}</span>`
      : html`<span ${root}>${avatarBlock(people.slice(0, counts[String(shows)]))}</span>`,
});
