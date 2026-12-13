# Button

One solid block with a thin slice in the accent at its end, flush with it. The slice is where the button tells what it is
doing: it parts when you come near, and only then. Light runs into it when you press, it grows across the block as the work gets done, and
then it closes.

It is a native `button` (WAI-ARIA button pattern). The click is the browser's own and never waits for anything.

| Kind | For |
| --- | --- |
| `main` | The one thing to do in a view: the block and its slice |
| `quiet` | Everything beside it: a plain block, no slice |
| `bare` | What should hardly be seen: words only |

## In a pair, and for "Delete"

| In the markup | For |
| --- | --- |
| `data-xpui-slice="none"` | A main button beside a quiet one on one surface, as in a dialog. No slice at rest or when you point at it. It comes in from the end while the button works, stays if that failed, and is gone afterwards |
| `data-xpui-tone="trouble"` | What can't be taken back. At rest it looks like any other. Pointed at with a mouse, reached with the keyboard or pressed, all of it takes the colour of trouble, and keeps it while it works, while it says that it is done, and until its slice is back. Say in its words what goes: "Delete project", not "OK" |

A dialog's "Delete" has both.

## With an icon

`icon("plus")` from `icons.ts` goes into the label, before or after the words: ``label: html`${icon("plus")}New project` ``. With
only an icon, write `data-xpui-icon="only"` and an `aria-label` that says what it does: the button is as wide as it is high, 44px.

## Telling it how the work is going

`mount(root)`, or `XPUI.button.mount(root)` with the classic script, gives the button's handle. A button that is mounted
already gives the same one.

```js
const save = XPUI.button.mount(document.querySelector(".xpui-button"));
const status = document.querySelector("#status");  // <p id="status" role="status"></p>
save.root.addEventListener("click", async () => {
  save.setWorking(true);               // how long it takes is not known
  status.textContent = "";
  try {
    await send((share) => save.setWorking(true, share)); // or it is: 0 to 1
    save.done();
    status.textContent = "Saved";      // a screen reader says this by itself. It would not read the button again
  } catch {
    save.fail();
    status.textContent = "That did not work. Your text is still here.";
  }
});
```

In a form, write `type="submit"` in place of `type="button"` and listen to the form's `submit` instead of the click. A
share that arrives late, while it says "Saved", is ignored.

| Call | What it shows |
| --- | --- |
| `setWorking(true)` | For the first 150ms nothing new, so quick work never flashes a waiting state. Then the working words, and the slice breathes. It stays under a quarter of the button, so nobody reads it as a share, and the words step aside for it |
| `setWorking(true, 0.4)` | The slice is exactly that share of the button. Call it again as the work gets further |
| `setWorking(false)` | Back to rest without a word. After `done()` or `fail()` it does nothing, so it can stand in a `finally` |
| `done()` | All slice, a tick and "Saved" for `holdMs` (1150), then it closes |
| `fail()` | The slice goes back in the colour of trouble and stays, with "Try again", until the work begins again |
| `reset()` | As if nothing had happened, also from "Saved" and "Try again": for when what it was about has changed |
| `setResting(true)` | There is nothing to do here, as on "In use": quiet, no slice, no press. Unlike `disabled` it keeps the focus. Its words are `resting` in the markup |

The button shows only what it has been told. It never makes up progress. While it works and while it says "Saved" it keeps
its width and the focus, and takes no second press (`aria-busy`, `aria-disabled`). A page says "Saved", or what failed, in
a `role="status"` of its own: the button only offers the words.

`data-xpui-state="working"` or `"failed"` in the markup opens the page in that state, for a server that knows.

## Words

All wordings stand in the markup (`__label`, `__working`, `__done`, `__failed`, `__resting`), so the button is as wide as
the longest from the start. A state without words keeps the label. The words for a state stay on one line, with their sign,
so keep them to two or three. Where room is tight, choose short ones: "Retry" in place of "Try again" makes it about 25px
narrower. Don't leave `__failed` out, its sign says that something is wrong. Change them in `.xpui-button__block`: the
script copies them into the slice at the next press or state. They keep 12px from the slice. Only real progress runs
through them: then they stand still. In a row or a table the button never gets narrower than its longest word. A word of
14 letters or more may break: it is hyphenated by the page's language (`lang`), or broken anywhere where the browser has no
hyphenation for it, and the button grows taller. The markup helper and the script mark such a button with `data-xpui-long`;
without a script, write it yourself.

## Inside another piece

`buttonMarkup({ label, working, done, failed, resting, kind, size, slice, tone, state, className, extra })` from `markup.ts` writes a
button without the `data-xpui` hook. The piece around it mounts it with `mountButtons(root, signal)` from `inside.ts`.

## For everyone

- The small size looks smaller and takes a 44px finger.
- A finger has no hover: parting, sinking and light start with the touch, and a scroll takes them back.
- Less movement: the slice jumps to its share, waiting stands still, nothing shrinks or spreads. Colour and words still change.
- Off has no block: a line, and the second ink. In use has the line too, and the full ink.
- More contrast: everything without the solid block gets a stronger edge. Forced colours: the system's button, with the slice in its highlight.
- Right to left: the slice stands on the left and grows to the right.
- Without JavaScript it is a plain button with its slice. Pointer and focus change its tone, and a press makes it sink.
- A page that slows or quickens the `--xpui-time-` tokens does so to the cut, the light and the words alike. The two waits,
  150ms before it says "Saving" and `holdMs` of "Saved", are for reading and stay.

**Size:** the script is 1.5 KB alone and 5.8 KB with the 4.3 KB that it shares with other pieces, minified and gzipped. The styles are 2.6 KB.
