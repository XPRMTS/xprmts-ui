# Drawer

One surface at the center or edge of the page, for what is done beside it: a few settings, details, something to look up. From
below it has a short line at the top, the part to hold. At the side of a page its whole edge is that part, and the line only shows
while it is held. Where letting go would close the drawer, the line grows and takes the accent.

For one question that has to be answered take the dialog. More than fits a window belongs on a page of its own.

A native `<dialog>` opened with `showModal()` (WAI-ARIA dialog pattern). Its name is the title.

```js
const drawer = XPUI.drawer.mount(document.querySelector(".xpui-drawer"));
drawer.root.addEventListener("xpui-drawer-send", async (event) => {
  drawer.button.setWorking(true);                   // and it stays open while the work goes on
  try {
    await save(new FormData(event.detail.form));
    drawer.button.done();
    drawer.close();                                 // and the page shows what came of it
  } catch {
    drawer.fail("That did not work. Nothing has changed.");
  }
});
```

| | |
| --- | --- |
| `open()`, `close()`, `isOpen` | From a script. The focus goes back to where it was |
| `fail(words)` | It went wrong: "Try again" on its button, the words over it, and they are read out |
| `button` | The main button, with all it can say: `setWorking()`, `done()`, `fail()`. Undefined without one |
| `xpui-drawer-send` | The main button, or Enter in a field. Nobody prevents it: it closes |
| `xpui-drawer-toggle` | `{ open, reason }`: "close", "send", "pull", "escape", "outside", "other", "left", or "call" for a script |

Anything inside with `data-xpui-close` closes it. What was typed stays in the fields: to take it back, call `form.reset()` when it closes.

## Closing it

"Close", Escape, a press on the page beside it, a tap on that line, or pulling it out: past a third of its way, or with a flick from
almost anywhere. Pull back before you let go, and it stays. The wrong way it gives by a twentieth and no more. Where something typed
would be lost, set `data-xpui-outside="false"`; then a press beside it does nothing.

It is pulled by the line and by the head. What scrolls inside it is never taken for a pull.

## Keyboard and screen reader

- The focus starts in the first field, or where you put `autofocus`, or else on "Close". Tab stays inside. It goes back at once,
  before the drawer has gone from sight, or if its button is gone by then, to what stands in its place.
- Around an open drawer a screen reader hears nothing of the page: say what worked after `close()`.
- The line is for hands. A screen reader is not told about it: "Close" does the same.
- Long contents take the keyboard, so they can be scrolled with it.

## Room

- 20px inside, and a main button as wide as what is above it.
- Set `data-xpui-edge="center"` to center the panel in the available space above the keyboard.
- For a side panel, use `"start"` or `"end"` (default). Below 640px, side panels open from the bottom.
- Use `"bottom"` for a bottom sheet at all widths. Set the width with `--xpui-drawer-width`.
- Title and main button stay in view, and what is between them scrolls. Over a phone's keyboard it stands on top of that.
- All rooms inside follow the spacing tokens. What doesn't: the buttons, high enough for a finger; the lines of text, which go with
  their letters; the line to pull; and the room to the edge of the window, which is the page's.
- It holds a `form`, so it can't stand inside another one: leave its button there, and put the drawer after the form.
- The page behind goes pale and can't be scrolled. In a shadow tree that lock does not reach the page.
- A drawer the browser can't show (hidden, or in Safari one inside an off-screen `content-visibility:auto` section) refuses to open and locks nothing. One that is moved in the page while it is open closes, with the reason "call".

## Good to know

- With `data-xpui-stands="true"` it is open in a place of its own, 340px high: no pale page, no captured focus. Closed, its button
  stands there, and a press opens it over the page.
- It leaves at the speed of the hand that let it go. Less movement: it is there at once and gone at once, and can still be pulled.
- Forced colors: the line has the system's, and its highlight where letting go closes it.
- Without JavaScript the browser opens and closes it (`command`, in browsers from 2025 on). It can't be pulled then.
- Inside another piece: `drawerMarkup()` from `markup.ts`, and `mountDrawers(root, signal)` from `inside.ts`.
