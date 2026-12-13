# Popover

One panel, and the button that opens it. The panel stands 8px from the button, with one edge of both in line, grows out of that
side as it comes, and goes the same way, a little quicker. It is one surface, with 16px of room on all four sides.

The button is the library's own, in its quiet kind. The panel is a `dialog` that is not modal (WAI-ARIA disclosure for the
button, `aria-expanded` and `aria-controls`; the panel has its heading as its name). The page around it stays in use.

## By keyboard

| Key | What it does |
| --- | --- |
| Enter, Space on the button | Opens it. The focus goes to `[autofocus]` in the panel, else to the first control, else to the panel. Pressed again, it closes |
| Tab | Through the panel, then on to what follows the button, and the panel closes. The button comes right before the panel, so Tab on the button goes in and never past it |
| Escape | Closes it, and the focus comes back to the button |

Opened with a mouse or a finger, the panel itself takes the focus, so that nothing in it is lit unasked. The next Tab goes to
the first control.

## What closes it

Escape, a press beside it, its button, another panel that opens, the focus going elsewhere, and a press on a link or on
anything with `data-xpui-close` inside it. A link closes it also when the page keeps it from leaving (`preventDefault`). With
Ctrl, Command or Shift it stays.

Every time, the root sends `xpui-popover-toggle`:

| `event.detail` | |
| --- | --- |
| `open` | `true` or `false` |
| `reason` | Only when it closed: `"escape"`, `"outside"`, `"other"`, `"left"` (the focus went on, or the button went away), `"opener"`, `"inside"`, `"call"` |

`mount(root)`, or `XPUI.popover.mount(root)` with the classic script, gives `open()`, `close()` and `isOpen`.

## What is in it

Anything. `popoverMarkup({ label, title, text, body, side, align, id, className })` from `markup.ts` writes one for another
piece, which mounts it with `mountPopovers(root, signal)` from `inside.ts`. Change what is inside while it is open, and it
finds its new place by itself. Past 480px, or with less room, the inside scrolls.

`copyMarkup({ name, value, copy, copied, failed })` is a value with the button that copies it, the same movement as our copy button
(`src/behaviours/copies.ts`): a second sheet slides out and lies down on top once the value is in the clipboard. The script says
"Copied" to a screen reader, and only when it is true. Where the browser refuses, as on a page without https, the sheets stay
apart for 4 seconds, the button says so and the value is selected.

## Where it stands

`side` and `align` say where. It turns to the other side where there is more room, and lines up with the other edge of its button at the edge of the window.
With `stands`, it is open from the start in a place of its own: it takes no focus, is no layer,
and closes only when someone uses it. Enter on the button then goes into it. Its room stays when it closes, and opened again
by a press it is over the page.

Two copies may have the same ids in their markup: the script gives the later one its own, and puts the old ones back on
`destroy`.

## For everyone

- Less movement: it only fades, and doesn't move or grow.
- More contrast: its line gets stronger. Forced colors: the system's colors and lines.
- Right to left: it starts at the right edge of its button.
- Without JavaScript the browser opens and closes it by itself (`popovertarget`). Where the browser can, it stands at the button.
- On a phone the field has 16px type, so that the page does not zoom in.

All room inside the panel, its distance from the button and the height of the field follow the spacing. The field is never lower than
32px, nor than 44px under a finger. The button keeps its height, and the width of the panel is a setting of its own.
