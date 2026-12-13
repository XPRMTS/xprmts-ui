# Logo row

Marks of clients or partners, each in a place of its own, cut apart from the next by an open gap because they are several things.
At rest every mark stands in one ink, `bone-2`, and every mark looks as heavy as the others. Point at one and its own color is
printed across it behind one straight edge, from the side the hand came in. The color of the mark the hand just left goes out
across the same cut at the same time, so the color seems to pass from one mark into the next. One mark at a time has its color.

## Marks

`logoPlaces(marks)` from `markup.ts` writes the places, each an `li`, for a `ul` with the piece's root:

```ts
html`<ul ${root} aria-label="Clients">${logoPlaces([{ name: "Quarrow", light: "#1f7a4d", dark: "#4fc98a", d: "M0 0H12…Z", href: "/work/quarrow" }])}</ul>`
```

| Field | What it is |
| --- | --- |
| `name` | The words of its link, or the name a screen reader says for its picture |
| `light`, `dark` | Its own color on a light ground and on a dark one, `#rrggbb` or `#rgb`. Pick colors that are at least 3 to 1 on `surface`: that is up to you and is not checked. Only the format is checked, and a value that is not a hex color is refused |
| `d` | Its outline in one color: SVG path data in absolute M, L, H, V, Q, C and Z, filled nonzero, words converted to outlines. A hole is drawn the other way round from what is around it. An outline with no area (a line, rings that cancel) is refused |
| `href` | Where it leads (the example's `/work/…` paths are placeholders: use your own). With it the mark is a link with its name as words, a stop for Tab, and the keyboard prints it like a hand. Without it the mark is a picture with its name (`role="img"`), no stop for Tab, and only a hand or a finger prints it. A row may mix both |

## Even weight, measured

`weigh.ts` measures each outline where the markup is written: its ink (the area a browser fills, holes out and overlaps once,
counted in 40 rows a unit) and the box of that ink. A mark's heft is ink^0.7 times box^0.3. Every mark in a row is scaled to the
same heft, as large as the one that first meets the edge of 78 by 30 px allows. Ink alone made light, open words the largest
thing in the row and a solid sign small; 0.7 was chosen by eye at 1x, light and dark, against 0.5, 0.6 and 0.8. The sizes stand in
the markup as each drawing's `width` and `height`, so the row has its size from the first paint, and nothing is measured in the page.

## Sizes

Each place is at least 104 px wide and 64 px high at the normal spacing (`space-3` twice and 32 px); as many go to a line as fit,
and the last line's places are as wide as the others. The row's outer corner is `radius-card`, the corners at the cuts `radius-cut`,
the cuts `gap-cut`. Nothing changes size while a mark prints.

## For everyone

- **Mouse and pen:** the color comes in from the side of the place the pointer came in at, and goes out on the side it leaves by.
  Moving from one mark to the next, the old one's color goes out toward the new one.
- **Keyboard:** Tab to a linked mark prints it, from the side of the mark the focus came from, and from the reading start for the
  first one. The ring is inside the place, clear of the row's round corner.
- **Finger:** a touch prints after 70 ms (`FINGER_MS`), so a scroll that starts on a mark lights nothing, and a scroll that comes
  later takes it back. It stays until a finger touches anywhere else.
- **Less movement:** the color is there whole in the first frame, and gone at once.
- **Right to left:** the places run from the right; the keyboard's first mark prints from the right.
- **Without JavaScript:** the place under the hand, or the link the keyboard is on, shows its color whole at once.
- **Forced colors:** marks in `CanvasText`, the printed one in `Highlight`, each place with a line.
- `handle.point(index, side)` prints a mark as if a hand came from `side` ("left" or "right"); `point(undefined)` takes it back.
  A real hand, finger or focus goes first.

Follows corners, spacing and speed; it has no accent of its own, the marks' colors are theirs.

**Size:** the script is 0.9 KB alone and 4.3 KB with the 3.4 KB it shares with other pieces, minified and gzipped (ES module,
counted with esbuild). The styles are 1.2 KB. `weigh.ts` and the sample outlines never ship.
