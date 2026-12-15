# Contact form section

A letter instead of a form. The subject stands large at the top, the message is the body of the sheet, and the name at the foot is the signature. Nothing has a box: one lit line shows where you write. The back of the paper is the accent color, and the edge that is turned up at the bottom is Send. Press it and the sheet folds in three and becomes the envelope, with the subject on it. The stamp comes only when the message has arrived.

- Give `letterInside` a `name` for the sheet, which only a screen reader says, and a different `id` for each form on the page.
- On `xpui-contact-form-section-send`, call `send(work)` straight away. Your function gets `{ name, email, subject, message }` and a signal. Resolve only after the message has arrived. Reject, and the letter unfolds with everything still in it and offers “Send again”.
- Escape takes a letter back while it is on its way: it unfolds, and the signal is aborted.
- The subject may stay empty. Then the envelope shows the first line of the message.
- Enter goes on to the next line of the letter and never sends it. Ctrl or Command with Enter does, from anywhere.
- What is missing is said where it belongs: the words on the line change, and a sign stands in the margin beside it.
- The sheet keeps its size from the first letter to the envelope and back. A long message scrolls inside it.
- “Write another” opens an empty sheet and keeps the name and email. The handle’s `reset()` keeps every word and ignores a late answer.
- Leaving with an unsent message fires `xpui-contact-form-section-leave` on the section at `pagehide`. The event contains no text.
- Without JavaScript or a send handler the browser posts the form to the current page. Set the form’s `action` for a different address.
- With less movement the letter is shut and open at once. Follows corners, speed and accent.
