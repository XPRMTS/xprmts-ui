# Menu

Several choices in one panel, and the button that opens it. The panel stands 8px from the button, with one edge of both in line,
and grows out of that side as it comes. Its rows touch, 6px from the panel's edge on all four sides. The chosen one keeps the
accent while the panel goes.

The button is the library's own, in its quiet kind. The pattern is the WAI-ARIA menu button: `aria-haspopup="menu"`,
`aria-expanded` and `aria-controls` on the button, `role="menu"` with a name of its own, and a `menuitem` for each choice. A
choice is a `button`, or an `a` if it goes somewhere.

## By hand

Press, slide, let go picks a choice in one movement. A short press opens it and leaves it open. A finger may be about to
scroll the page, so it has to rest on the button for 160ms before the menu comes. Let go beside it, and it closes.

## By keyboard

| Key | What it does |
| --- | --- |
| Enter, Space, arrow down on the button | Opens it, with the first choice lit. It stands at once |
| Arrow up on the button | Opens it, with the last choice lit |
| Arrows | To the next or the one before, and round |
| Home, End | To the first, to the last |
| A letter | To the next choice that begins so. Letters typed together are one word |
| Enter, Space | Chooses |
| Escape | Closes it, and the focus comes back to the button |
| Tab | Closes it and goes on |

A choice can name a key of its own in `aria-keyshortcuts`: `F2`, `Delete`, `Control+D`. The script listens for it while the
focus is on the menu or its button, so a key that is shown always works. It is not shown where there is no mouse.

## What it says

| Event on the root | `event.detail` |
| --- | --- |
| `xpui-menu-choose` | `value`: what stands in `data-xpui-value` of the choice |
| `xpui-menu-toggle` | `open`. When it closed also `reason`: `"chosen"`, `"escape"`, `"outside"`, `"other"` (another panel opened), `"left"` (the focus went on, or the button went away), `"opener"`, `"call"` |

When `xpui-menu-choose` comes, the menu is on its way out and the focus is back on the button. So a dialog that opens then
gives the focus back to the button when it closes. A link that the page keeps from leaving (`preventDefault`) was chosen all the
same. With Ctrl, Command or Shift a link opens elsewhere and the menu stays.

`mount(root)`, or `XPUI.menu.mount(root)` with the classic script, gives `open()`, `close()`, `isOpen`, and `point(value)`,
which lights a choice and chooses nothing.

## What is in it

`menuMarkup({ label, name, items, side, align, id, className })` from `markup.ts` writes one for another piece, which mounts it
with `mountMenus(root, signal)` from `inside.ts`. A choice is `{ label, value }`, and if it needs it:

- `icon`: give one to every choice or to none.
- `key`: `{ press: "F2", shown: "F2" }`.
- `href`: it is a link.
- `off`: it can be seen and reached, and not chosen now (`aria-disabled`).
- `takesAway`: it deletes something. Quiet at rest, and in the colour of trouble when pointed at. A line stands before it. Put it
  last, and offer a way back, or ask first.

Past 480px, or with less room, it scrolls. There are no menus inside menus: more than about eight choices want another shape.

## Where it stands

As the popover: `side` and `align` say where. At the edge of the window it turns, or lines up with the button's other edge. With
`stands` it is open from the start in a place of its own, and takes no focus until someone uses it.

## For everyone

- Less movement: it only fades, and doesn't move or grow.
- More contrast: the panel gets a stronger line. Forced colours: the system's colours, and the choice you are on in its highlight.
- A choice is 40px high, and 44px where there is no mouse.

The height of a row, the room beside its words, the room inside the panel and its distance from the button follow the spacing. A row
is never lower than 32px, nor than 44px under a finger, and the room inside the panel stays between 4 and 8px. The button keeps its
height and the icons keep their size: they go with the letters.
- Without JavaScript the browser opens and closes it (`popovertarget`), and links in it work.
