# Icon set

The house's interface icons: 42 of them, as inline SVG from a typed module. No icon font and no sprite file. The glyphs are
Phosphor Bold, from `@phosphor-icons/core` 2.1.1 (MIT; the notice is in `THIRD-PARTY.md` at the root): crisp, bold and from a
real set, as the shop's ruling of Oct 18 2026 asks. Only their path data is copied into `src/icons/drawings.ts`, and the package
is not a dependency. `src/icons/sources.ts` names the Phosphor glyph behind each of ours.

```ts
import { icon, search, close } from "…/src/icons/index.ts";

html`<button class="…">${icon(search)}Search</button>`;  // beside words: hidden from a screen reader
html`<button class="…">${icon(close, { label: "Close" })}</button>`;  // alone: it takes a name
```

Each icon is its own export, so a page gets only the ones it imports. `icon()` writes the whole drawing on the `<svg>` (one
path, `fill="currentColor"`), so an icon looks right with no stylesheet at all. The stylesheet, `xpui-icon-set.css`, adds three
things: an icon never shrinks in a row, in a line of text it stands on the middle of the small letters, and the arrows are
mirrored on a page written from the right.

## The drawing

| | |
| --- | --- |
| Source | Phosphor Bold, `@phosphor-icons/core` 2.1.1, `assets/bold/<name>-bold.svg`, the path as it is |
| Grid | 256 by 256, Phosphor's. The shapes keep about 4 to 28 from its edge |
| Shape | One filled path, no line, so its weight grows with the icon |
| Colour | `currentColor` only: the color of the words around it |

The 42, with Phosphor's name where it differs: `arrow-right`, `arrow-left`, `arrow-up`, `arrow-down`, `chevron-right`
(caret-right), `chevron-left` (caret-left), `chevron-up` (caret-up), `chevron-down` (caret-down), `external` (arrow-up-right,
the house's ↗ for a link that leaves the site), `close` (x), `menu` (list), `more` (dots-three), `grip` (dots-six-vertical),
`search` (magnifying-glass), `plus`, `minus`, `check`, `copy`, `bin` (trash), `edit` (pencil-simple), `download`
(download-simple), `upload` (upload-simple), `link`, `folder`, `settings` (sliders-horizontal), `user`, `mail`
(envelope-simple), `calendar` (calendar-blank), `clock`, `info`, `warning`, `error` (x-circle), `success` (check-circle), `eye`,
`eye-off` (eye-closed), `lock` (lock-simple), `play`, `pause`, `volume` (speaker-high), `mute` (speaker-x), `sun`, `moon`.

Info, error and success stand in a ring, warning in a triangle: each differs in shape and mark, never in color alone. Phosphor
has no square warning, so `warning` is not the square of the library's "needs attention" sign. Its `menu` is three lines,
where the site header draws two.

## Options

`icon(drawing, { label, size, className, mirrors })`:

| Option | What it does |
| --- | --- |
| `label` | The name, for an icon with no words beside it: `role="img"` and `aria-label`. Without it the icon has `aria-hidden="true"`. An empty label throws: leave it out instead |
| `size` | Width and height in px, 16 by default. Phosphor Bold, drawn on a 256 grid; checked at 16, 20 and 24px |
| `className` | One more class, for the piece that places it |
| `mirrors` | `false` keeps an arrow pointing where it points on a page written from the right, for a way on a map or a screen |

## The piece

| Parameter | What it does |
| --- | --- |
| Shows: `card` (default), `all` or `one` | Twelve icons, as on the start page; every icon with its name; or the one icon a page copies |
| Icon: any of the 42, `arrow-right` by default | The icon it shows with `one` |
| Size: 16 to 32px, step 4, 24 by default | Width and height. The shapes grow with it |

On the start page the card is twelve icons in six columns, in the text color, standing still. Nothing moves and nothing loops.
`demo.ts` is all "none": there is nothing to press and nothing to play.

## Right to left, forced colors, less movement

- Mirrored on a page written from the right: arrow right, arrow left, chevron right, chevron left and external. Not mirrored:
  up and down, the clock (clocks run one way everywhere), play and the sound icons (they follow a tape, not the line), and the
  things in the world (search, edit, link and the rest). A page needs `dir="rtl"` and its `lang`.
- Forced colors: the fill is `currentColor`, so it takes the system's text color, `LinkText` in a link and `ButtonText` on a
  button. The stylesheet sets no color.
- Less movement: nothing moves.
- Without JavaScript: the same. The script does nothing, and a page may leave it out.

## Size

In bytes, 1 KB is 1000. The paths are 10,056 in all: 71 (minus) to 643 (eye), 239 on average. One icon's markup, decorative,
is 220 to 790. Every drawing together is 3.68 KB minified and gzipped. One icon with `icon()` is 1.18 KB gzipped: about 0.73 is
the `html` helper that every piece's markup already brings, about 0.33 is `icon()`, and one drawing alone is 0.15 KB. The piece's script is 2.29 KB
gzipped with the part it shares with the others, the same as the key cap's: alone it is nothing. The styles are 0.45 KB.

## Not tested

- Looked at in headless Chromium and WebKit at 1x and 2x, not on a real phone or a screen at 125 or 150%.
- Firefox was not opened.
- A screen reader was not run: the names and `aria-hidden` are checked in the markup only.
- The pieces that draw their own icons today (button, menu, navigation menu, site header, list row, select, pagination, toast,
  cursor caption, breadcrumb, text link, checkbox, alert) do not use the set yet.
