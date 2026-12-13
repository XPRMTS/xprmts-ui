# Radio group

The rows lie on one surface, with a highlight on your choice. Choose another, and the highlight reaches for it with its front edge, gets a
little narrower on the way, and lands there in one piece. A word it passes turns its colour exactly where the edge is. And
the one you chose tells you what follows from it.

**Cards: one per view.** They are the loud ones, made for the one question that matters: who may see this, which plan, what
happens now. For two or more questions on one form use `rows`: "quiet" has a grey highlight and only the sign in the accent,
"list" has no surface at all, only round signs and words. A select or the segmented switch may fit better still.

Every row holds a native `input type="radio"` in its own `label`, in a `fieldset` with a `legend`. The arrow keys, Tab, Space,
`name`, `value`, `required`, `disabled`, the form, its reset and the back button are the browser's. The highlight goes by
`checked` alone, so a reset and the back button put it in its place too.

## What you write

`radioGroupMarkup({ title, name, choices, chosen })` from `markup.ts` writes a question.

| In a choice | What it does |
| --- | --- |
| `value` | What the form sends |
| `words` | The choice. It can stand alone, and the row is as high as a finger all the same |
| `note` | What it means, in one line that everyone reads before they choose |
| `more` | What follows from it, in a line or two, only while it is chosen |
| `disabled` | It stays in the list and can't be chosen. Say why in `note` |

| For all of it | What it does |
| --- | --- |
| `rows` | "cards", and without it too; "quiet"; "list" |
| `chosen` | The `value` it opens with. Without one nothing is chosen yet |
| `disabled` | All of it is off, and what is chosen can still be read |
| `required`, `trouble`, `refused` | See below |

Listen for the native `change`, and read `root.querySelector("input:checked").value`.

A script that sets `checked` itself is told to nobody. Call `refresh()` after it: the highlight goes there, and the group
no longer counts as wrong where a choice was missing:

```js
// in a <script type="module">, so that it runs after the group's own script
const group = XPUI.radioGroup.mount(document.querySelector(".xpui-radio-group"));
group.root.querySelector('[value="link"]').checked = true;
group.refresh();
```

**Each question needs a `name` of its own.** Radio buttons with one name are one question to a browser, and choosing in one piece
would empty the other. In two different forms they don't meet. Outside a form, where a name is sent to nobody, the second
piece gets a new one by itself.

## The room it keeps

The script puts an invisible measure of the rows behind them, with every `more` in one place, so it keeps the room for the
longest. Nothing below the group moves when someone chooses, at any width, also when the chosen row has no `more`. Rows that come,
go or say something else are measured again. Without the script no room is kept, and what stands below moves by the difference.
`radioGroupMarkup()` alone has no `data-xpui`, so no script mounts it by itself: call `XPUI.radioGroup.mount()` on it.

## Other pieces in a row

A link, a status light, an avatar, a number that rolls or a button can stand in `words`, `note` or `more`. While the highlight moves it
carries a copy of the rows in its own colours, because a word can only change its colour along an edge where it is there twice. As
soon as it has arrived the copy is gone and the chosen row itself is seen, so whatever is in it goes on working. What draws itself
in a row moves nothing. Only words of another height do, and rows that come or go.

A piece that writes its words in a colour of its own, as the text link does, keeps that colour on the highlight: look whether it can be read there.

## Something is wrong

With `required` a form is held back until one is chosen. Then the marks take the colour of trouble, and the shared sign stands
in front of the sentence in `trouble`, below the rows. It shows once the browser has found the choice missing, or from the start
with `refused` (`aria-invalid="true"` on the `fieldset`), when a server has sent the form back. It goes with the first choice,
and its room stays.

## For everyone

- The keyboard's ring goes around the whole group, because the arrow keys go through all of it.
- The line in `more` is not part of a choice's name. It is said once the row is chosen: of a number the number, of a button its label.
- The whole row can be pressed, at least 44px high under a finger. In a list it is the sign and the words, and not the empty ground beside them.
  A link in the words is pressed by itself.
- Press and slide off, and nothing is chosen.
- Less movement: the choice is there at once. Right to left: the marks stand on the right.
- Long words are hyphenated by the page's language (`lang`), and broken anywhere only where that is not enough. Beside a long
  text or in a table the group asks for 240px, and takes less only where the place itself is narrower.
- More contrast: stronger edges. Forced colours: the system's own. On paper the choice stays filled.
- Without JavaScript the rows change by a short ease, the room below is not kept, and `more` is not said. The rest is the same.

**Size:** the script is 6.3 KB with what it shares with other pieces, minified and gzipped. The styles are 2.8 KB.
