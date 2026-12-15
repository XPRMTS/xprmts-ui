# Toggle group

Several switches in a row, any number of them on. Neighbours that are on stand on one ground. Every switch has a single ground
that is always there, and one number says how far it has come: a tint under a pointer, a little more under a press, all of it
when it is on. So it goes straight from one to the other without a dip, and the corners between neighbours flatten with it until
they are one shape. No edge passes a letter. Going off is the same backwards, and the tint stays away until the pointer moves.

- Real checkboxes: Tab, Space, the form values, reset and `change` are the browser's own. A form sends the name once for each.
- `values()` says what is on, `set([...])` puts exactly those on.
- Give the row its name, and a short label its full word: "Monday" for "Mon".
- For one choice out of several use the button group.
- Less movement: the ground is there at once. Without JavaScript everything works, with the movement, and only the tint comes back at once.
- Follows corners, spacing and speed. The accent only in its focus ring.
