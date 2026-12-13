# Input group

A text field with parts joined to it: words in front or behind (`https://`, `kg`), an icon, or a button that copies. The box is the
field, so the edge, the ring and the marker at the caret go round all of it, and the parts lie in it edge to edge. A part has the
quiet button's fill, and only its outer corners are round.

At the moment of use the joined button does the copy button's movement across its whole end of the field. "Copied" lands in the
accent, and while it stays the whole box takes the accent ring, as a field in use does, then eases back.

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
  the same without a press. If the browser refuses, "Failed" stands for 4 seconds, the field has the focus and its text is selected,
  so the visitor's own keys can copy it. The button keeps its name, and a status line says "Copied" or why not.
- The button is as high as the field and holds still when pressed: it must not come away from the edge. Its focus ring is the button's own.
- `measure()` on the handle: the caret has moved in a way the browser doesn't tell, such as a script that sets `value`. For `type="email"`
  and `type="number"` no browser says where the caret is, so only the ring shows: use `type="text"` with `inputmode`.
- `holdMs` (option, `data-xpui-hold-ms`): how long "Copied" stays, 1400 by default.
- A narrow page: from 256px wide. The text field gives way first and ends in an ellipsis. A grid or a flex row around it can shrink it.
- Not in it yet: a sentence for a wrong value (the form field's `setWrong` is not mounted here), and a small size.
- Less movement: the words and the color change at once. Without JavaScript the field is a field, and the button does nothing.
- Sizes (gzip): script 11.97 KB with the shared part (the button, the copy movement and the caret), about 1.7 KB alone; styles 1.1 KB.
- Follows corners, spacing, accent and speed.
