# Date range picker

From and to in one movement: press the first day, pull to the last, let go. Two presses do the same, and so do the keys. It is
built on our date picker's days (`../date-picker/dates.ts`): the same reading of typed days in the language of the page, the same
six-week sheet.

The stretch is one piece of the accent color with hard edges. Its days are written once more in the other ink on that color and cut
to its outline, so the edge cuts straight through the figures. At the end of a week it runs out of the box and comes back in below.
Its outer ends follow the corners (`--xpui-radius-row`, at most half a week's height); the edge under the hand stays straight until
it is let go. Between the two fields the shut slice opens into the same color and says how many nights or days, written in the same
frame as the edge moves. Its room is there from the start, for "888 nights", so the fields never move.

Every month has six weeks (`--xpui-date-range-picker-row`, 36px each), so the box never changes its height: 338px with the defaults.

**Taking hold of either end changes only that end.** A pull never runs over a closed day: it stops before it, a short bar stands
there (but not at the end of a row, where the stretch goes on in the next and a bar would stand alone), and the line over the days
says why and where it stops ("December 25 is closed: ends December 24", "Open until November 30"). A press with no
night before the closed day begins the stay again from the day pressed, and the line says that ("December 25 is closed: starts
again December 28"). The line is never higher than its bar: if the words don't fit it, the month goes short ("Dec 25 is closed: ends Dec 24"), and then the closed day stands alone. Waiting with the hand just above or below the days turns the month under it, and the pull goes on there.
With no days to count, the cell between the fields is not drawn: it keeps its room.

On a phone a finger that goes up or down scrolls the page and chooses nothing. A finger that goes sideways pulls at once; one that
rests 220ms takes hold, and then the page stays still.

## By keyboard

| Key | What it does |
| --- | --- |
| Arrow keys | A day or a week. In a right-to-left language the sideways arrows swap |
| Shift and arrow keys | Pulls the stretch from the end that has the focus; the other end stays |
| Home, End | The first and the last day of the week |
| Page up, Page down | A month |
| Enter, Space | The first press begins a stretch, the second ends it. Pressed on an end, that end comes along |
| Escape | Gives up a pull, or puts an end back that was taken |

Two days can be typed or pasted into one field: `12/17/2026 - 12/24/2026`.

## What it tells the page

`xpui-date-range-picker-change` on the root once the days are chosen, and `xpui-date-range-picker-pull` with every day the hand
gains or loses. Both have `detail.start`, `detail.end` (`"2026-12-24"`, or `""`), `detail.nights` and `detail.days`: the chosen
days for `change`, the days under the hand for `pull`. `mount(root)` gives `value()` (always the chosen days, also while a hand
pulls), `set(start, end)` and `disable(rule)`: `disable((day) => day.d === 13)`. A rule of the page's own is asked day by day for
ten years from the first day; further than that the days are taken as open.

## Options

`counts` (`"nights"` or `"days"`), `locale`, `first` (0 for Sunday), `min`, `max` and `off` (ISO days, or `weekends`, as
`data-xpui-off="2026-12-25 weekends"`), and the words: `night`, `nights`, `day`, `days`, `askFirst`, `askLast`, `wrongShape`,
`closed`, `stops`, `restarts`, `until`, `since`, `before`, `to`.

## In a form

The two fields send their days as `2026-12-24`, each in a hidden field of the field's name. They hold what is chosen: an end that is
only looked at, with the keys or a resting pointer, shows in the drawing and the count, never in the form, until it is pressed. A
hand that pulls is written along in the fields, since letting go chooses it. A typed day that can't be taken stays in its field as
typed, with its complaint, and is not sent. Reset and the Back button bring back the days the page wrote (the fields' `value`
attributes), also after the piece was mounted again. Days typed before the script ran are read as typing once it has.

`set(start, end)` and the page's own days stop at a closed day or the last day, as a pull does, and the line says why. A first day
that can't be taken stands in its field as if typed, with its complaint, and is not chosen.

A finger that rests on a day and lifts without moving chooses nothing (a phone sends no click after a long press). A pull given up
with Escape chooses nothing either, wherever the hand lets go.

Without a script the two fields are plain text fields and go with the form as they are typed.

## Size

7.8 KB of script and 2.2 KB of style of its own, gzipped (about 10 KB); with the date picker's `dates.ts` about 11 KB, and about
20 KB with every shared part it uses.

## What it does not do

It does not choose a time, and it knows no time zone: a day is a day, and a week in which the clocks change has seven nights.
