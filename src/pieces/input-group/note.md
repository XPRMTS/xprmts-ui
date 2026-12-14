# Input group

The field fills its column. A prefix or suffix meets the outer edge. The Copy button sits inside the field with a gap around it.

When the field is narrow, the button shows only the copy icon. Its accessible name stays the same.
The check mark and live status confirm that the full value was copied. If the browser refuses, the field selects the text for manual copying.

In an empty page (the files come from `npm run build`, in `dist/`):

```html
<link rel="stylesheet" href="xpui-tokens.css">
<link rel="stylesheet" href="xpui-button.css">
<link rel="stylesheet" href="xpui-form-field.css">
<link rel="stylesheet" href="xpui-input-group.css">
<script defer src="xpui-input-group-classic.js"></script>

<div class="xpui-input-group" data-xpui="input-group">…</div>
```

The inside is `inputGroupInside({ id, label, name, help, start, end, copy, input })` from `markup.ts`. The three sample fields are the default and the two presets: an Invite link with `copy: "Copy invite link"` (the default), a Website with `start: "https://"`, and a Weight with `end: "kg"`.

- Words are real labels of the text field: a press on them goes to the text, and a screen reader reads them with the name ("Weight kg").
  `start` and `end` take an icon (`html`${icon("copy")}``) as well. The text field has no edge of its own.
- The button copies what is in the field when it is pressed, so a field the visitor has changed copies the new text. `copy()` on the handle does
  the same without a press. If the browser refuses, the button shows an error for 4 seconds. The field selects its text,
  so the visitor's own keys can copy it. The button keeps its name, and a status line says "Copied" or why not.
- The button keeps a 44px minimum target. Only the inner copy animation moves. The outer field stays in place.
- `measure()` on the handle: the caret has moved in a way the browser doesn't tell, such as a script that sets `value`. For `type="email"`
  and `type="number"` no browser says where the caret is, so only the ring shows: use `type="text"` with `inputmode`.
- `holdMs` (option, `data-xpui-hold-ms`): how long "Copied" stays, 1400 by default.
- A narrow page: from 256px wide. The text field gives way first and ends in an ellipsis. A grid or a flex row around it can shrink it.
- Not in it yet: a sentence for a wrong value (the form field's `setWrong` is not mounted here), and a small size.
- Less movement: the words and the color change at once. Without JavaScript the field is a field, and the button does nothing.
- Sizes (gzip): script 11.97 KB with the shared part (the button, the copy movement and the caret), about 1.7 KB alone; styles 1.1 KB.
- Follows corners, spacing, accent and speed.
