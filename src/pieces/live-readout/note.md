# Live readout

A label, a number with its unit, and how it changed, for something that is measured all the time.

- **Press the number and it stands still,** to be read. Ctrl+C or Cmd+C copies it. The newest number runs on small beside it, in place of the words, until the numbers stop: then the words say so. Press again, and the large one catches up in one movement. `hold(true)` and `hold(false)` do the same.
- The light in front says live, stopped or trouble: `set(null, "Stopped at 11:20", "stopped")` leaves the number as it is, and the next number makes it live again. Without words of yours it says "Stopped" or "Trouble".
- `set("1,046", "+216 in the last minute")` on the handle, as often as you like. You write the number, so it has your separators and decimals. Both change together: without words there are none, and no arrow.
- The digits are equally wide and the unit stays at the edge. A longer number grows into free room: "Room for digits" says how long it can get.
- A screen reader hears label, number, unit and change politely, once at the start of a change and then every ten seconds at most, always the newest, and none while the number is held.
- An arrow swings up or down with the sign your words begin with, and lies level without one. It has no color: up isn't good everywhere.
- The digits are our rolling number: only the ones that change roll. Less movement: the new number is there at once. Without JavaScript it shows what the page was sent with, and can't be held.
- Follows corners, spacing and speed.

**Size:** the script, with the inside of the status light and the rolling number, is 7.1 KB alone and 10.2 KB with the 3.1 KB that it shares with other pieces, minified and gzipped. The styles are 1.3 KB.
