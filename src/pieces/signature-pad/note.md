# Signature pad

Draw your name, or tap the sheet and type it: the same pen writes both. The colour runs from the pen, and the ink grows inside it as a point that follows your hand, from where you began to where you stopped.

- The line is one filled shape. A slow stroke is wide and a quick one thin, both within limits, so nothing pools where the hand rests. It is pointed at both ends. The steps of a mouse and a small tremble are levelled, and a loop stays as large as it was drawn. A pen's pressure changes the width too.
- Draw with a mouse, a finger or a pen. A tap leaves a dot once something is drawn. On an empty sheet, or on a typed name, a tap is for typing.
- The hand is our own, drawn for this piece: A to Z, small letters, digits, `. , - ' &` and the accents of western and northern Europe, with ß, ø and ł. A name with any other sign stands on the line in Inter instead. A long name is written smaller, and its line gets thinner with it.
- **Undo** takes the last stroke or letter back along its own way, also with Ctrl Z. **Clear** takes everything, and Undo after it brings everything back. Both stand in the corner of the sheet and only while they can do something. The sheet never changes its size.
- You can add a line by hand under a typed name. Typing on a sheet that was only drawn on begins a new one, and Undo brings the drawing back.
- A form sends `signature`, an SVG with one path for each stroke in dark ink on a clear ground, and `signature-name`, the typed name. An empty sheet says “Please sign here”. Reset clears it.
- The pad sends `xpui-signature-pad-change` after every stroke and every change of the name, with `detail.action` (`stroke`, `name`, `undo`, `clear`), `detail.signed` and `detail.name`.
- `toSVG()` gives a string, `toPNG()` a data URL at 1320 × 660, `sign("A. Sample")` writes a name, and `check()` says whether it is signed and shows the sentence if not.
- With less movement the ink is dry at once, and Undo and Clear are immediate. Without JavaScript it is a text field with a label, and the name goes with the form.
- Follows corners, spacing, speed and accent.
