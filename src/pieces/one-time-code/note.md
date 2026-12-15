# One-time code

One text field with six places (four to eight), for the code that comes by text or mail. It is one real field with
`autocomplete="one-time-code"` and the number keyboard: a phone offers the code, a screen reader meets one field, and paste,
Backspace in the middle and the caret work as in any other.

- Typing, pasting "123 456" and the phone's fill all end as the six signs. A pasted or filled code lands place by place.
- The marker on the edge follows the caret from place to place, as in every field of ours.
- `xpui-one-time-code-complete` on the piece, with `detail.code`, once every place is filled. Then the field is quiet and waits.
- `accept()`: the places close up into one word, and the word of confirmation takes its place. `reject("sentence")`: the signs stay,
  one sentence says so, and the next sign typed takes it back. `reset()` and a form that is reset: empty and ready.
- In a form it sends one value, under `name="code"`. Letters are sent in capitals.
- `fill("482913")` makes a code land as if it was pasted. It tells nobody that it is complete.
- The places are as wide as the room allows, up to 52px, in whole pixels. The code is read from the left on a page written from the right.
- Less movement: the signs are there at once, and the places close up at once. Without JavaScript it is a text field with a pattern.
- Follows corners, spacing, accent and speed.
