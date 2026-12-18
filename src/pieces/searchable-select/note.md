# Searchable select

A text field and a list as one combobox, for a list that is too long to read through. Type to narrow the list, use the arrow keys
and Enter, or press a row. It is as quick with five hundred rows as with five.

- The letters that were found keep their ink while the rest of the row is quieter, so no word changes its width. The rows that fit are
  there at once, and the panel grows and shrinks softly to fit them.
- One highlight glides between the rows for the keyboard and the pointer. A word changes its ink exactly where the highlight covers
  it. The row it is on stays the same one as the list narrows, unless that very row has gone: then it is the first that is left.
- A list longer than its room has no scrollbar: the panel's own edge is thicker beside the part that is in sight, and lights up while
  it moves or is pointed at. It can be dragged, and pressed above or below. It takes no width.
- The list ends after a whole row. Scrolled by hand it comes to rest on whole rows, and the highlight stays in sight.
- The edge of the field is thicker at the cursor, and goes along when the text is cleared or a row is chosen.
- Arrow keys open it and move; Page up and Page down go by seven; Home and End are the list's once the arrow keys have been used
  and the text field's before that; Enter chooses and never sends the form; Escape closes and puts the choice back in the field.
- Tap the field to open or close the list. During a search, tap the text to move the cursor. The arrow always toggles the list.
- Nothing found says so in words, and "Show all papers" is the next step, also with Enter.
- The form sends the value of the chosen row under the name of the field. Without a choice the form is not sent, and a sentence
  says so (`data-xpui-missing`). A form that is reset goes back to the row it began with.
- `xpui-searchable-select-choose` on the piece, with `detail.value` and `detail.label`. On the handle: `value()`, `choose(value)`,
  `search(text)`, `open()`, `close()`, `clear()`, `reset()`.
- The list opens over the page, as wide as the field, and turns to the other side where there is more room. `Stands open` keeps it
  open in a place of its own, whose room stays when it closes or gets shorter.
- Two copies with the same `id` on one page: the second one gets a number behind its ids, and everything that names them goes along.
- In forced colours the browser's own scrollbar is back. Less movement: everything lands at once. Without JavaScript: a text field.
- Follows corners, spacing, accent and speed.
