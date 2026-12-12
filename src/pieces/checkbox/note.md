# Checkbox

The fill comes across the box, and all the way is yes. The box that stands for all the others is as full as its list, with
"2 of 3" beside it.

Each box is a native `input type="checkbox"` in its own `label`. The press, Space, `name`, `value`, `required`, `disabled`, the
form, its reset and the back button are the browser's. At rest the look hangs on `:checked` alone, so it is right whoever
ticked the box.

## What you write

`checkboxMarkup({ title, all, boxes })` from `markup.ts` writes a list, and `checkboxRow(box)` one row to add to it later.

| In a box | What it does |
| --- | --- |
| `words` | The label. A link in it is pressed by itself |
| `name`, `value`, `checked`, `disabled`, `required` | As on the input |
| `trouble` | A sentence under the words for while the box is needed and still empty. It keeps its room from the start |
| `refused` | Opens with that sentence shown, when a server has sent the form back |
| `extra` | Anything else for the input. A box without words, as in a table, needs an `aria-label` here |

Listen for the native `change`. It comes once for each press, also on the box for all, and by then every box is right.

## The box for all

It is the row with `data-xpui-all`. It has no name, so a form sends nothing for it. From partly full a press ticks all of
them, and the next one none. It is the input's own `indeterminate`, so a screen reader hears "mixed", and the count belongs to
the label. One of forty is drawn as a fifth, and one missing leaves a fifth open, so "some" never looks like none or all.

Boxes that are off don't count and don't change. Rows that come, go, or are switched off and on are counted again. A row
that is only hidden still counts, because the form still sends it.

A script that sets `checked` itself is told to nobody. Call `refresh()` after it: the fill moves and the list is counted.

```js
// in a <script type="module">, so that it runs after the boxes' own script
const list = XPUI.checkbox.mount(document.querySelector(".xpui-checkbox"));
list.root.querySelector('[value="invoices"]').checked = true;
list.refresh();
```

`count: "{on} von {all}"` in the markup helper, or `data-xpui-count` on the list, says the count in another language.

## Something is wrong

A box that is needed stays an empty box: its edge takes the colour of trouble, and the shared sign stands in front of the
sentence below. That shows when the browser has found it missing (`:user-invalid`: someone tried to send the form, or ticked the
box and emptied it again) or when the input has `aria-invalid="true"`. Both go when it is ticked and come back when it is emptied. The sentence is part of
the label while it shows, so it is read with the box.

The browser also shows its own bubble when a form is held back. To do without it, give the form `novalidate`, check it yourself
and set `aria-invalid="true"`.

## For everyone

- In a list the whole row takes the press, 44px high. A single box is often a consent, so there only the box and its words do, 44px
  high, and not the empty ground around them. A box that stands alone, as in a table, takes 44px both ways and stands in the middle.
- An open cut means the fill is on its way, nothing else. A pointer is answered in the edge and the tone, never in the fill.
- Off: no fill, a thin line, the second ink. A tick stays.
- In a row, a grid or a table it keeps its longest word whole, whatever long text stands beside it. A word of 14 letters or more
  may be broken: `checkboxTag` writes `data-xpui-long` on such words, and in HTML of your own you add it. The page's language
  (`lang`) hyphenates it where the browser can leave shorter words alone (not Safari).
- A Space that was already held down when the focus arrives ticks nothing.
- Less movement: everything lands at once. Right to left: the fill comes from the right.
- More contrast: a stronger edge. Forced colours: the system's own. On paper a ticked box stays filled.
- Without JavaScript all of it works but the box for all, which is not shown: nobody would count.

**Weight**, gzipped: 3.7 KB with its stylesheet, without what all pieces share. Copied by itself, shared part included, 5.9 KB.
