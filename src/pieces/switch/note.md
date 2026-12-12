# Switch

The slice stands at the end you chose. While a change is being made it is cut off and breathes, and it closes when that is
really done. If it was not, the slice goes back by itself, and the line under the name says so and stays.

It is a native `input type="checkbox"` with `role="switch"` in a `label`: the press, Space, the name in a form, `required`,
`disabled`, reset, the back button and the events are the browser's. At rest the look hangs on `:checked` alone, so it is right
whoever turned it.

## Telling it how long a change takes

```js
// in a <script type="module">, so that it runs after the switch's own script
const backup = XPUI.switch.mount(document.querySelector(".xpui-switch"));

backup.root.addEventListener("change", ({ target }) => {
  backup.until(save(target.checked));  // a promise
});

async function save(on) {
  const answer = await fetch("/backup", { method: "POST", body: JSON.stringify({ on }) });
  if (!answer.ok) throw new Error("not saved");  // only an error says that it failed
}
```

| Call | What it does |
| --- | --- |
| `until(promise)` | Call it while you handle the `change`. Nothing new shows for the first 150ms, so quick work never flashes a waiting state. Then the line says what is happening, and the slice breathes until the promise is done |
| `reset()` | Forgets what was asked, and puts it back to how it last really stood |

Without `until` a change is done as soon as it is made.

- **It fails** when the promise does. The switch goes back without a `change`, because your own code knows. The slice stays cut
  off in the colour of trouble until the next press, which tries again.
- **Nobody answers.** After `giveUpMs` (30 seconds) it counts as failed. If the answer still comes, and nobody has pressed
  since, it counts.
- **Pressed again while it waits: the other way round.** It turns back at once, your page gets a new `change`, and from then on
  only the newer promise counts. The answer to the older one is never shown, whenever it comes. Should the newer one fail,
  the switch stands where the last change that worked has left it.

A script that sets `checked` itself needs nothing more: the switch stands there. Followed by `until`, it moves there and waits.

## Words

`switchMarkup({ name, words, field, value, on, disabled, state, extra })` from `markup.ts` writes it. `words` is one line, or a
line for each moment: `on`, `off`, `turningOn`, `turningOff`, `failed`. The last three have English words of their own when you
leave them out. All of them stand in the markup in one place, so the row never changes its height. Say in `failed` what is wrong
and that a press tries again. Without `words` there is only the name: then keep to changes that can't fail.

`data-xpui-state="working"` or `"failed"` in the markup opens the page in that state, for a server that knows. `checked` then
says what was asked for, or how it stands after the failure.

## For everyone

- An open cut means that something is not finished, nothing else. A pointer is answered in tone and edge, also when it rests there.
- The whole row takes the press. The slice can also be dragged, and past the middle counts. A finger that moves up or down
  scrolls the page.
- A screen reader hears the switch, its state and its line. The line is announced when it changes by itself: at work, done, failed.
- In a row, a grid or a table it keeps its longest word whole, whatever long text stands beside it. A word of 14 letters or more
  may be broken: `switchTag` writes `data-xpui-long` on such words, and in HTML of your own you add it. The page's language
  (`lang`) hyphenates it where the browser can leave shorter words alone (not Safari).
- A Space that was already held down when the focus arrives turns nothing.
- Off limits: no fill, a thin line, a pale slice at its side, the second ink.
- Less movement: it lands at once, and waiting is cut off and stands still. Right to left: on is on the left.
- Forced colours: the system's own. More contrast: stronger edges.
- Without JavaScript it is a switch that a form can send. Only dragging and waiting are missing.

**Weight**, gzipped: 4.3 KB with its stylesheet, without what all pieces share. Copied by itself, shared part included, 7.2 KB.
