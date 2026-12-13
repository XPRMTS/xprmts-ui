# Tooltip

One name plate for a whole row of tools. It comes at the tool you point at, runs along to the next, and has the tool's key
inside it. The row is one surface, 4px around its tools, and the plate stands 6px from it.

It is for a row of buttons that has no room for words. Where there is room, write the words on the buttons. Never put
anything in the plate that people have to know: many never see it.

## By hand

It comes 40ms after a pointer has entered a tool (`wait`), so that crossing the row quickly shows nothing, can be read from its first frame, goes to the next tool at once, and goes away 120ms after the
pointer has left. It stays while the pointer is on the plate itself. Who presses before it has come doesn't need it.

A finger that rests on a tool for 260ms reads its name, above the thumb, and can slide along the row. Letting go then presses
nothing. A shorter tap is a press.

## By keyboard

| Key | What it does |
| --- | --- |
| Tab | Goes from tool to tool. The name is there at once |
| Enter, Space | Presses the tool |
| Escape | Takes the name away, and nothing else. The focus stays |
| The key in the plate | Presses its tool, while the focus is on the row, or the pointer is and the focus is nowhere |

A tool names its key in `aria-keyshortcuts` (one key, without Control and the like), and `data-xpui-key` is how it stands in
the plate. It is not shown where there is no mouse.

## What it says

The row is a `group` with a name, and the tools are buttons. A tool that is only an icon has its name in `aria-label`, and the
plate repeats it. A tool with a word on it has more in its plate: that is its description (`aria-describedby`) while it is
shown. The pattern is the WAI-ARIA tooltip: `role="tooltip"`, no focus of its own, nothing in it to press.

It sends no events of its own. Listen for `click` on the tools; `data-xpui-value` says which.

`mount(root)`, or `XPUI.tooltip.mount(root)` with the classic script, gives `point(value)`, which names the tool with that value
and presses nothing. `point()` takes the name away.

## What is in it

`tooltipMarkup({ name, tools, side, stands, id, className })` from `markup.ts` writes a row for another piece, which mounts it
with `mountTooltips(root, signal)` from `inside.ts`. A tool is `{ label, value }`, and if it needs it:

- `icon`: then `label` stands only in the plate.
- `more`: for a tool with its word on it, what the plate says.
- `key`: `{ press: "D", shown: "D" }`.

The words come from `title`, which is also what a page without JavaScript shows. The script takes it away, or the browser would
show a second one. The tools are read when the row is mounted: after adding one, `destroy()` and mount it again.

## Where it stands

Above the tool, or below it (`side`), and on the other side where there is more room. At the edge of the window it shifts. It
closes no menu and no popover. With `stands` one name is there from the start, in a place of its own beside the row.

## For everyone

- Less movement: it only fades, and is at the next tool at once.
- More contrast: the row and the plate get a stronger line. Forced colors: the system's colors, and the named tool in its highlight.
- A tool is 44px wide or more and 36px high, and 44px where there is no mouse.

The spacing sets the room around the tools, beside the words and between row and plate. The size of the key and of the icons
does not follow it: they go with the letters. Nor does a tool get narrower than 44px, for a finger.
