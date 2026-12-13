# Right-click menu

A list of things that each have a menu, where somebody points. The menu opens at the pointer or the finger, stood 8px from it as
the menu stands from its button, and with exactly the menu's own motion. The file that was pressed stays lit, and the rest of the
list gives way to the page's ground a shade while the menu is there, with the menu's own spring in and out. The menu is the
library's [menu](../menu/note.md), composed and not copied: its panel, its rows, its keys, "Delete" quiet until pointed at. Only
the place it hangs from is new, a point that moves to the pointer.

```html
<div class="xpui-right-click-menu" data-xpui="right-click-menu">…</div>
```

## How it opens

| By | What it does |
| --- | --- |
| Right click | Opens at the pointer. The browser's own menu stays away on a file, and everywhere else it stays |
| A finger that rests | Opens at the finger after 500ms (`holdMs`). A finger that moves more than 10px sooner is scrolling, and nothing is taken from it: no value, no light, no focus. After it has opened, the finger doesn't scroll the page, and the mouse events that some browsers send after a rest (`detail` above 0, for 320ms) are not taken for a press. A key or a script's `click()` never is |
| Shift+F10 or the menu key | On the focused file. Opens under it, with the first choice lit and the focus on it. A key held down opens once |

Where there is no room it stands on the other side of the pointer (above it, or ending at it), and never leaves the window.
Escape, a press beside it and a choice close it. After Escape and a choice the focus is on the file again; so it is after a
press on bare ground, and a press on another focusable thing takes it there. A right click away from the files is the browser's.

## What it says

| Event on the root | `event.detail` |
| --- | --- |
| `xpui-right-click-menu-choose` | `value`: the choice (`data-xpui-value` of the menu row). `file`: the `data-xpui-value` of the file it was made on |

The menu's own `xpui-menu-toggle` and `xpui-menu-choose` come up from it as well. The menu has closed, and the focus is on the
file, when the event comes. `mount(root)`, or `XPUI.rightClickMenu.mount(root)` with the classic script, gives `isOpen` and `close()`.

## What is in it

`rightClickMarkup(root, { files, items, hint })` from `markup.ts`. A file is `{ name, value, kind }` and a choice is the menu's
(`{ label, value, key, takesAway }`, see its note). The menu's button is still in the markup, folded to a point with no size, and hidden from
everyone: it is only where the menu hangs from. Its `aria-label` says "Options for" and the file's name. A file is a list item that
the keyboard reaches (`tabindex="0"`) and that the hint under the list describes (`aria-describedby`), so that Shift+F10 is
said to someone who can't see it.

## For everyone

- Less movement: the menu and the fade of the rest only fade, and don't move or grow, and each still goes softly.
- More contrast: the surface has a stronger line. Forced colors: the system's colors, and the lit file in `Highlight`.
- Rows are 40px high, and 44px where there is no mouse. 256px is the least width; the name and its kind go on two lines there.
- The rest fades toward the page's own ground, as the dialog does, so on a light page it goes paler and on a dark one darker.
  `dim` (0 to 90%) says how far.
- Without JavaScript the browser's own menu is all there is, and nothing in the markup says otherwise.

Sizes (gzipped): the script is 13.1 KB with the shared part, which is 2.4 KB, so 10.7 KB alone. Nearly all of that is the menu and
the button it contains: the menu's own script is 12.2 KB with the shared part, so this piece adds 0.9 KB. The styles are 1.0 KB, and
the menu's and the button's come with it (`uses`).
