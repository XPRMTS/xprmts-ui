# Text input

The browser's own `input` in our form field: label above, one line of help, and one sentence when something is wrong that says what to do about it. The edge is thicker above and below the caret and goes with it, as in every form field.

- **Kinds.** Text, email, number, phone and web address. Each brings its own keyboard on a phone, its own check and a sentence of its own. They are written so that the caret keeps its place: email and number are `type="text"` with `inputmode` and a `pattern` (a `type="number"` or `type="email"` field has no caret for the marker), phone is `type="tel"`, a web address `type="url"` and has to start with `https://`.
- **States.** `required` unless the field is optional, `readonly` (read, select, copy; it is sent), `disabled` (switched off, not sent).
- **Height.** Help and fault stand in the same place and take turns, so the field is as high with the fault as without it, also where the longer sentence needs two lines.
- **Size.** `data-xpui-size="small"` is 36px high, like the small segmented switch, and 44px with 16px letters under a thumb: below 16px Safari on a phone zooms in.
- **Without a label to see.** `data-xpui-label="hidden"` where the page has its own name beside the field: a screen reader still hears the label. With `help: ""` the line below takes room only once it says something.
- **Check.** The browser's (`required`, `type`, `pattern`), said in our words (`data-xpui-missing`, `data-xpui-wrong`). It speaks when the field is left or sent, and takes it back at the first right letter. `setWrong("This address is taken.")` for what only your server knows.
- **Pasted with a space.** A kind with a keyboard of its own takes the space off when the field is left. Free text is never touched.
- **Form.** It is a real field: `name`, `value`, `reset`, `required` and the form's own check. A browser that has filled it in shows it in our colours.
- `hush(true)` while something plays by itself: a sentence that comes then is not read out.
- Less movement: the sentence changes at once. Without JavaScript the browser shows its own messages.
- Follows corners, spacing, accent and speed.
