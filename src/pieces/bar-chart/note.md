# Bar chart

Bars from a plain table. The number belongs to the bar that is read: it stands in its middle and never moves there. The bar that
was read before leaves its height behind as a fine line, so more or less is seen at once. No bar moves or gets wider while it is
read; the others step back.

- **What you write** is a table: a name in each row, a series in each column (`barChartTag` in `markup.ts` writes one). A cell's
  `data-xpui-value` is the number, and what it says is for people. An empty cell is missing, never a zero. `data-xpui-short` is the
  name for under the axis. Without JavaScript the table itself is seen.
- **The number** stands at one height for the whole chart, so along the bars it only goes sideways: at the foot of the bars, next to the
  names, where every bar is wide and long enough for it, and otherwise (narrow, short, stacked, missing, below zero) in the row above
  the drawing. It is there in the same moment as the colour of its bar.
- **The line:** 350 ms on a bar and it counts as read. Once the hand rests on another one, for 160 ms, the height of the first runs there
  as a line from its end to the far side, behind the bars between, and goes by itself. On a quick way along the bars there is none. No part
  of a stack is compared, only the whole.
- **Several series** stand side by side, or on top of each other with `data-xpui-stacked="true"`. Above the stack the whole is read. Four at most.
- On the root: `data-xpui-unit`, `data-xpui-before`, `data-xpui-signed` (a plus for changes), and the sentences `data-xpui-empty`,
  `data-xpui-loading`, `data-xpui-missing`, `data-xpui-together`.
- **The scale** always has zero, and two to five round steps. From 10,000 on it is short (12K); the number that is read is always whole.

| Call | What |
| --- | --- |
| `set({ names, short, series })` | Moves to new data, also with more or fewer names. `null` is a missing value |
| `wait()` | New data is on its way: the bars sink, the scale and the names stay |
| `read(i, k)`, `read(null)` | Reads one value, as a hand would. Behind the last series of a stack is the whole |

`xpui-bar-chart-read` comes from the root with `detail.name`, `detail.series` and `detail.value`.

- **Mouse** reads what is nearest. **Finger:** sideways reads, up and down scrolls the page; a tap reads, the same tap closes. While a
  finger moves, the number stands above the drawing. **Keys:** one tab stop; left, right, Home, End, Page up and down, and up and down between series. Escape closes.
- **A screen reader** has the table, and hears "Tuesday, Laptop: 97" for each value that is read.
- Less movement: everything is there at once. Forced colours: the system's own.
- Follows corners (the outer ends), spacing (between the bars, the title and the names of the series), speed and accent. `--xpui-bar-chart-1` to `-4` are the series' colours.
- Best up to 31 names on a phone, and about 60 on a wide page. More belong in a line.
