# Line chart

Lines from a plain table. The hand is a hard cut through time: up to the value that is read the lines are lit, what comes after is
pale, with one sharp edge through all of them. The numbers stand still at the ends of the lines, beside the drawing.

- **What you write** is a table: a name in each row, a line in each column (`lineChartTag` in `markup.ts` writes one). A cell's
  `data-xpui-value` is the number, and what it says is for people. An empty cell is missing, never a zero: the line ends there and
  begins again after it, and a value on its own is a point. `data-xpui-short` is the name for under the axis. Without JavaScript the
  table itself is seen.
- **The curve** is soft and never leaves its values: between two values it stays between them (a monotone cubic). The first and the
  last value lie on the edges. With `data-xpui-filled="true"` the area under it is one piece of colour, and the scale has zero.
- **The scale** has two to five round steps. It has zero when the lowest value is under half the highest, and stays near the data
  otherwise. From 10,000 on it is short (12K); the number that is read is always whole.
- **The numbers** are always there: the latest value while nothing is read, and the one at the cut while something is. Only the figures
  change, never their place. Two that would touch move apart, as far up as down, and each has the sign of its line. A value that is
  missing is a quiet dash.
- **The cut** is always at a real value, the nearest one. Between two values the hand moves nothing; from one to the next the points go
  along the lines, once. It comes in from the ends of the lines, and goes out there again when the hand leaves.
- **Several lines** (four at most) are solid and told apart by colour and by their names. From 560 px wide the names stand behind the
  numbers at the ends of the lines; narrower, they stand under the title.
- **A name is a button.** Pressing it hides its line: it sinks to the base line, and the scale follows. The last line that is shown
  can't be hidden. Pointing at a name lights its line, and the others step back.
- On the root: `data-xpui-unit`, `data-xpui-before`, `data-xpui-signed` (a plus for changes), `data-xpui-filled`, and the sentences
  `data-xpui-empty`, `data-xpui-loading`, `data-xpui-missing`.

| Call | What |
| --- | --- |
| `set({ names, short, series })` | Moves from the old data to the new in one go, also with more or fewer names. `null` is a missing value |
| `wait()` | New data is on its way: the lines sink, and the scale and the names stay |
| `read(i)`, `read(null)` | Reads one value, as a hand would |
| `show(k, on)` | Shows a line or hides it |

`xpui-line-chart-read` comes from the root with `detail.name` and `detail.values` (the series and its value, for each line), and
`xpui-line-chart-series` when a line is shown or hidden.

- **Mouse** reads where it is. **Finger:** sideways reads, up and down scrolls the page; a tap reads, the same tap closes. **Keys:**
  one tab stop; left, right, up, down, Home, End, Page up and down. Escape closes.
- **A screen reader** has the table, and hears "March: Harbor 8, Hillside 6" for each value that is read.
- Less movement: everything is there at once. Forced colours: the lines have their own system colours, and lines two to four are
  also told apart by their dashes.
- Follows corners (the signs), spacing (the title and the names), speed and accent. `--xpui-line-chart-1` to `-4`
  are the colours of the lines, and `--xpui-line-chart-ground` is what stands round the points: the surface the chart lies on.
- Best up to 31 names on a phone and about 60 on a wide page. A line of 200 values is smooth and still readable.
