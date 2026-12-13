# Date picker

One day, or a stay of two days. Each field is a text field for the day in the language of the page (`24.12.2026`, `12/24/2026`),
and a button beside it opens the calendar. What is typed is read in that language's order with any separator, as `2026-12-24`,
or as eight figures. The form gets the day as `2026-12-24` in a hidden field of the same name, so a server never parses a
language.

In a stay, everything from the first day to the last is one surface. The two chosen days are in the accent, the days between them in one
even tint of it. At the end of a row, and of a month, it runs to the edge and goes on in the next.

A month has only the weeks it needs: four, five or six. All of them share one height (`--xpui-date-picker-month`, 240px), so no month
leaves a row empty and turning from one to the next moves nothing around the days.

Pointing at a later day while the last day is still to be chosen takes the end of the stay along, and the number of nights under the
calendar turns with it, digit by digit (our rolling number). Nothing is chosen until it is pressed: then the last day fills with the
accent. A new first day gathers the old stay into itself.

**A stay never runs over a closed day.** Pointing past one it stops the day before, and the count says why: "3 nights. December 24 is
closed". What is shown is what a press chooses. Where no night fits, the press begins a new stay instead, and the count says so: "December 24 is closed: starts again December 27". A typed stay over a closed
day is refused with the same words. One that the page sets stays as it is.

## By keyboard

| Key | What it does |
| --- | --- |
| Enter, Space on a calendar button | Opens it, with the focus on the chosen day (else today). One that stands open never closes: the button takes the focus into it |
| Arrow keys | A day or a week. In a right-to-left language the sideways arrows swap |
| Home, End | The first and the last day of the week |
| Page up, Page down | A month. With Shift, a year |
| Enter, Space on a day | Chooses it. In a stay, the first press chooses the first day and a later one the last; a day on or before the first starts again |
| Escape | Closes it, and the focus comes back to the button. One that stands open stays as it is |

## What it tells the page

`xpui-date-picker-change` on the root, with `detail.start`, `detail.end` (`"2026-12-24"`, or `""`) and `detail.nights`.
`mount(root)` gives `value()`, `set(start, end)`, `open()`, `close()`, `isOpen` and `disable(rule)`: `disable((day) => day.d === 13)`.

## Options

`range`, `locale`, `first` (0 for Sunday), `min`, `max` and `off` (ISO days, or `weekends`, as `data-xpui-off="2026-12-24 weekends"`),
and the words: `ask`, `askFirst`, `askLast`, `night`, `nights`, `today`, `wrongShape`, `closed`, `before`, `stops` (`"{day} is closed"`) and `restarts` (`"{day} is closed: starts again {from}"`).

## What it does not do

It does not choose a time, and it knows no time zone: a day is a day. A day that is off can be typed, and then it says so.
