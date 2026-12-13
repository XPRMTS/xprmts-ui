# Dialog

One question that needs an answer, on one surface. The answers lie in it with the same room left, right and below, as wide and as
high as each other. It comes and goes as a whole, with its words on it.

The answer that does it is dark and the harmless one quiet. Where something is lost for good, the dark one takes the color of
trouble when it is pointed at or pressed. Its slice comes in only while there is something to tell: work, or what went wrong.

A native `<dialog>` opened with `showModal()` (WAI-ARIA dialog pattern, and alert dialog where it has to be answered).

| Holds | For |
| --- | --- |
| A question | Title, a sentence or two, two answers. Say what goes: "Delete project" and "Keep it", never "Yes" or "OK" |
| A field | One thing to type, such as a name. Its edge is thicker at the caret, as in every field. What is wrong stands beside its label, and the edge shows it once the field is left. Fields you add are checked by the browser before it counts as answered. More than three belong in a drawer |
| Something long | It scrolls, the title and the answers stay in view |

## Connecting it

It closes by itself on any answer. Tell it that the answer takes time, and it stays until you say how it went.

```js
const dialog = XPUI.dialog.mount(document.querySelector(".xpui-dialog"));
dialog.root.addEventListener("xpui-dialog-answer", async ({ detail }) => {
  dialog.setWorking(true);       // before anything that takes time
  try {
    await rename(detail.value);  // what was typed, without the spaces around it
    dialog.done();               // "Renamed", and it closes
  } catch {
    dialog.fail("There is a project with that name"); // stays, with "Try again"
  }
});
```

| | |
| --- | --- |
| `open()`, `close()`, `isOpen` | From a script, such as a row of a menu. The focus goes back to where it was |
| `setWorking(true)`, `setWorking(true, 0.4)` | The button's own working state. The other answer is off, and Escape waits |
| `done()` | Its last word, 420ms to read it, then it closes. Like `fail()` it answers an answer: news of older work does nothing |
| `fail(words)` | It stays, with "Try again". The words stand over the field, or else over the answers, and are read out |
| `xpui-dialog-answer` | Somebody has answered. `event.preventDefault()` keeps it open as well |
| `xpui-dialog-toggle` | `{ open, reason }`: "cancel", "answer", "escape", "outside", "other", "left", or "call" for a script |

Anything inside with `data-xpui-close` closes it, as "Keep it" does. What was typed is then taken back; what was answered stays.
A field that is `required` and left empty says what is missing, in a place that is kept free for it, so nothing jumps.

Around an open dialog a screen reader hears nothing of the page. Say what worked once it has closed: when `xpui-dialog-toggle` comes
with the reason "answer".

A second dialog can open over it, also one inside it (put there by a script: in plain HTML write it beside). The first waits as it is, and each answers for itself: events of the inner one
don't reach the outer one. `showModal()`, or a button of yours with `command`, opens it just as well.

## Keyboard and screen reader

- The focus starts where it does no harm: in the field, its words selected; or on "Keep it" where something is lost for good; or
  else on the main answer. Tab stays inside. It goes back to what opened the dialog at once, before it has gone from sight, or if
  that is gone by then, to what stands in its place.
- Escape counts as the harmless answer. While an answer is under way it does nothing. A key that an input method has is not ours.
- Its name is the title, and the sentence is read with it. `alertdialog` where only an answer closes it, else `dialog`.
- Only the word that can be seen is a button's name. "Deleting" and what went wrong are said in a line of its own.
- Long contents take the keyboard, so they can be scrolled with it.

## The page behind it

Goes pale, its own ground at 80%. It can't be scrolled, and nothing on it moves when its scrollbar goes. In a shadow tree that
lock does not reach the page. A press on it nods the dialog by 3px, or closes it where `data-xpui-outside="true"` is set.

A dialog the browser can't show (hidden, or in Safari one inside an off-screen `content-visibility:auto` section) refuses to open and locks nothing. One that is moved in the page while it is open closes, with the reason "call".

## Room

As wide as `--xpui-dialog-width`, 16px from the edges of the window, with 20px inside and 8px between the answers. Two
answers that don't fit side by side, with every wording they can show, go one above the other: the one that does it directly under
the question, the harmless one last, nearest the thumb. Over a phone's keyboard it stands in the middle of what is left. It holds a `form`, so it can't stand inside another one:
leave its button there, and put the dialog after the form.

All rooms inside follow the spacing tokens. What doesn't: the answers and the field, 44px high for a finger; the lines of text, which
go with their letters; and the room to the edge of the window, which is the page's.

## Standing open

With `data-xpui-stands="true"` it is open in a place of its own on the page: no pale page, no captured focus, nothing read out. Once
answered, its button stands in that place, and a press opens it over the page. `open()` from a script unfolds it in its place again.

- Less movement: it stands at once and is gone at once.
- Forced colors: the system's, with a line round the field.
- Without JavaScript the browser opens and closes it (`command`, in browsers from 2025 on), and both answers close it.
- Inside another piece: `dialogMarkup()` from `markup.ts`, and `mountDialogs(root, signal)` from `inside.ts`.
