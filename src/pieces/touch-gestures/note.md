# Touch gestures

Lean, flick, tap the side, pull down to close: one shared set, so every picture and sheet answers your hand the same way. The
piece shows it on four plates in the library's colors and a sheet over them. The set itself is `src/behaviours/gestures.ts`, for
Swipe actions, Pull to refresh and any piece that is pulled.

## Pictures

Put the image directly inside the plate, before the title. The plate clips the corners once.
Images fill the frame and crop from the center. Use `object-position` on the image to keep a subject in view.

## By hand

| Gesture | What it does |
| --- | --- |
| Lean | The pictures follow the hand sideways at 0.6 of its travel, less past the commit distance, and much less where there is no picture. Let go short, they go home on a spring |
| Flick | Let go past a third of the width (at most 120px), or faster than 0.45px a millisecond after 12px: the next picture. A hand that rested 50ms before it let go has no speed left |
| Tap a side | A click on the left or right third steps back or forward. The middle third does nothing. From the right, the sides swap |
| Pull down | The sheet follows the hand down, all of it. Past a third of its height, or with a flick, it goes; else it comes back |

Nothing happens on pointerdown: a step comes with the release or the click. The pointer is held only once a drag is known to be
sideways, so a click on anything inside stays its own. A drag that goes up or down more than sideways moves no picture, and on a
touch screen the page scrolls (`touch-action: pan-y`). Once a drag is sideways the page does not scroll. A thumb that pushes up on
the sheet scrolls the page where the browser knows `pan-down` (not Safari). The click after a drag is no tap.

## By keyboard and screen reader

The position rail follows the current picture. Press any segment to go directly to its picture.

Previous and Next stand beside the count (quiet buttons, "Previous picture", "Next picture"); at an end the one that has no picture
rests (`disabled`), and if it had the focus, the other one takes it. An Enter still held down there presses nothing. The stage is
one stop (`role="group"`, "picture stack"): Left and Right arrows step; a key held down from before does nothing, its own repeats
go on. About opens the sheet (`aria-expanded`). While it is open, Escape with the focus in the piece closes it before anything
around hears the key, so a dialog the piece stands in stays open. Each step by hand, key or button is read out once, politely:
"North Light, 3 of 4".

## Calls

`mount(root)`, or `XPUI.touchGestures.mount(root)` with the classic script, gives `index` (from 0), `step(1)` or `step(-1)`
(`false` at an end), `open()`, `close()` and `reset()` (the first picture, no sheet, at once). Calls send no event and say
nothing to a screen reader.

| Event on the root | When |
| --- | --- |
| `xpui-touch-gestures-step` | Another picture by hand: `detail.index`, `detail.by` is `"pull"`, `"tap"`, `"key"` or `"press"` |
| `xpui-touch-gestures-close` | The sheet went by hand: `detail.by` is `"pull"`, `"key"` or `"press"` |

The module exports both names as `events`.

## The shared set (`src/behaviours/gestures.ts`)

```ts
onPull(element, signal, { axis: "x" | "y", ways: () => [-1, 1], distance?: (size) => px, follow?: 0.6, within?, reduced?: () => boolean, can?(way), move?(lean, size), end(way, speed, size) })
onSides(element, signal, (way) => ...)   // -1 left third, 1 right third, on the click
onKeys(element, signal, { ArrowLeft: () => true, Escape: () => false }) // true: done, and the key is taken; a key held from before does nothing
decide(travel, speed, distance, ways)    // the release rule: a way, or 0 for home
lean(travel, distance, follow, isFree)   // how far it leans
```

Its header says the rest: `way` is as the screen goes; give the element `touch-action` for its axis; `within` is a still element to
measure in when the pulled one moves with the hand (a sheet, a row); while a drag is ours the element has `data-xpui-pulled`.
The piece uses `within: stage` for the sheet. `distance` is where a release commits and up to where it leans freely: a row with
80px of actions says `() => 80`.

## For everyone

- With reduced motion, the next picture and sheet appear immediately. Every gesture still works.
- Without JavaScript the plates are a rail that scrolls sideways; the count and About are not shown, the sheet stays hidden.
- Forced colors: a line around each plate and the sheet.
- Right to left: the pictures come from the left, and arrows and sides swap.

Sizes: as wide as its place, up to 560px, three quarters as high as wide, with a 44px line under it; from 256px. It follows corners, spacing,
accent and speed. Script 9.2 KB gzipped with the shared part (6.6 KB of it shared: the gestures, the springs and the library's button), so
2.6 KB alone; styles 1.1 KB.
