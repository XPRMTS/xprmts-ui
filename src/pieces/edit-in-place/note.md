# Edit in place

Words on the page that become a field when they are pressed. The words do not move a pixel: the field lies exactly over them, so its letters stand where theirs stood, and only the surface grows out around them. The marker stands where the words were pressed. Saving closes the surface back into the words.

- It is a heading or one line of small text (`kind`). One line only: the words are cut with "…" when they do not fit, and the field scrolls.
- The words are a button, so the keyboard reaches them: Enter or Space opens it with the marker at the end. A mouse opens it at the press, a finger on the tap.
- Enter saves, Escape brings the old words back, leaving the field saves. Written with nothing in it, Enter says "Write something first." (`data-xpui-empty` on the root changes the sentence), and leaving puts the old words back.
- Saving: the root gets `xpui-edit-in-place-save` with `detail.value`. Give `detail.until(promise)` your own save and the field waits for it (it goes quiet and cannot be written in meanwhile). If the promise fails, the field stays open with what was written, says "That did not save. What you wrote is still here." (`data-xpui-failed` changes it) and waits for Enter or Escape. Without `until` the words change at once. `xpui-edit-in-place-change` with `detail.value` tells the page when they stand.
- At rest the words carry a quiet dotted line under them: that is what tells a finger and the keyboard that they can be changed (a mouse also gets the text cursor, and the line darkens as it points). The line takes no room and the letters do not move. The keyboard reaches the words with Tab, and a ring shows on them there.
- Handle: `value()`, `edit()`, `draft(text)`, `save()`, `cancel()`, `set(words)`, `reset()`.
- The marker is the library's own, on the surface's edge (`src/behaviours/caret.ts`, untouched). The surface and its ring follow the form field.
- Without JavaScript the words are only words. Less movement: the surface is there at once.
- The line height of the small text is odd (23px) on purpose: a field and a button round the half-leading of an even one differently in Chromium, and the letters stand a pixel apart. Another size or typeface needs the same check, with the letters measured.
- Follows corners (the surface), spacing, speed and accent (ring and marker). Size: see the page's list.
