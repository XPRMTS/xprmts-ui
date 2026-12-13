# Tag input

A field of words. Type one and end it with a comma or Enter, or just leave the field: it is a tag. Paste "print, collage, music" and
three tags come.

- The typed word becomes its tag where it stands: the text field has the inset a tag has, so nothing moves. At a comma the edge that
  was at the caret runs round the word, and is the tag's own edge in the end. Typing never waits for it; three quick commas work.
- Backspace in an empty field turns the last tag back into text, to mend it. Left arrow at the start goes to the tags; there the
  arrows move from tag to tag, and Backspace or Delete takes one away, with the focus on the next one.
- Every tag has a real button, "Remove print". A tag that is typed twice stays in the field with a sentence, and the one that is there
  blinks once.
- In a form every tag is sent under one name (`name="topics"`): `new FormData(form).getAll("topics")`. A form that is reset
  brings back the tags it began with. What is still typed when the form is sent becomes a tag first.
- `xpui-tag-input-change` on the piece, with `detail.tags`. On the handle: `tags()`, `add(words)`, `remove(word)`, `clear()`,
  `reset()`, `setWrong(sentence)`, `measure()`.
- A tag has 40 letters at most. A longer word is never cut: it stays in the field with the sentence "That word is over 40 letters." In a
  pasted list the others come and the sentence says how many did not. A pasted list has no other limit.
- One line (`data-xpui-line`): the box keeps its height and its width. What has no room goes into a count in front of the tags, "+3", or
  behind them, and the newest tags stay beside the place to type. Press a count and the line starts with the tags it holds; type and it
  is back at the end. Tab and the arrows reach the counts like the tags, and the count says its words to a screen reader ("3 more:
  collage, paper, ink"). Tags come and go at once there, and `add` and `remove` fit the line again. On a finger the counts and the
  remove buttons press at 44 px, and never over a word.
- A screen reader hears "print added", "print removed" and "print, editing", and the sentence of a mistake.
- Less movement: tags come and go at once. Without JavaScript the text field is there, and the tags that were written in.
- Follows corners, spacing, accent and speed. Its edge and its marker at the caret are the form field's, from `caret.ts`.
