A day to pick a time from. The row is one sky from midnight to midnight: 24 blades are slits in it, and the open hour is a window on it, with the sun or
the moon behind a large time.

**At rest** there is nothing else. Minutes, the other one of am and pm, and Clear ease in together when a mouse is over the open place, when the keyboard
is in the piece, or after a finger has touched it, until the next press elsewhere. While the hours slide they are gone, and midnight and noon are named below.
The time never moves for any of it, and nothing runs while nobody touches it.

It stands on a native `<input type="time">`, which stays the field of the form: `name`, `value`, `min`, `max`, `step` (in seconds,
as HTML has it), `required`, `disabled`, `readonly` and a reset are the browser's own, and a page may change them while the piece is mounted.

- **Without JavaScript:** that field, with its label. Same name, same value.
- **Pattern:** WAI-ARIA slider, beside a text field and two toggle buttons for am and pm, in a group named by the label.
- **Events:** the field's own `input` all the way and one `change` at the end. Both bubble, so listen on the piece or on the form.
- **From code:** `get()`, `set("14:00")`, `set("")` and `reset()`. They tell nobody.
- **The label** is out of sight and still there for a screen reader; `data-xpui-label` on the piece shows it. Without JavaScript everyone sees it.
- **Words:** the label is in the markup. The others are attributes: `data-xpui-hint`, `-am`, `-pm`, `-clear`, `-none`, `-typing`, `-earliest`, `-latest`, `-nonsense`, `-needed`.
- A page that writes to the field itself also sends `input`, or the piece doesn't know.

**In a hand** the blades fan out beside the open hour, further on the side it is going to. The sun grows a little and follows with some weight, and at night a few
small stars turn with the hours, above and below the time and never beside it. Let go, everything closes up again.

What was decided:
- **Where a hand takes hold** keeps its time. From there it runs evenly to midnight at the left edge and to the last time of the day at the right one, so no part of the row does nothing, nothing jumps, and left is always earlier. After an edge has been touched, the place alone decides.
- **The colours of the day** are in `src/behaviours/sky.ts`, without a word about the picker, for any piece that wants the same sky.
- **Light only ever adds,** in the colour of the sun itself. A blade that comes out beside the open hour begins in the window's own colours, so it is never a bright line.
- **Every word has 4.5 to 1** on the sky, the sun, the moon and the glow, at all 1440 minutes. The moon is a quiet blue for that reason.
- **Edges and seams stand on whole pixels** of the screen at rest. While they move they go between them.
- **The mark at the caret** comes out of the line under a typed time.
- **A finger's first touch** on minutes, am, pm or Clear that are still out of sight only brings them. The second one presses. A slide from there moves the hours.
- **Whoever slides along the minutes** keeps seeing them: the finger is on them.
- **The focus a mouse leaves behind** shows nothing once the mouse has gone. The next key does.
- **The hour under a pointer opens** and its neighbours give way, only between the open place and the end of the row.
- **The chosen one of am and pm** stands on the line of the time, the other above it. They change places.
- **The row takes exactly its own height.** The hour over a thumb and what is said below lie over what is beside the row, so a container that hides what sticks out cuts them.
- **The time stands in the middle for the eye,** not by the boxes of its letters, with about a fourteenth of the open hour free on both sides of the widest time, with am and pm or without.
- **In a low row** the minutes go first. The time, am and pm, and Clear stay. In a wide one that isn't high they go down while someone types, because the line under the time would strike them out.
- **Steps** count from midnight, not from `min` as the browser's own do: from 8:10 in quarters is 8:15. A `step` the page changes is followed, and while the piece is mounted the field itself has `step="any"`, so a typed 2:47 is never refused for it.
- **The arrow keys** go from quarter to quarter, also where the steps are 5 minutes. A finer time is slid, pressed or typed.
- **A time from the page that is outside the limits** stays, and the form calls it invalid. One that a person asks for becomes the limit, and mouse, thumb and key are told the same.
- **Typed without am or pm** it stays in its half of the day. Where the limits leave one half only, it is that one: "2" from 8:00 to 18:00 is 2 pm. Whoever has pressed am or pm is taken at their word.
- **An emptied text** puts the old time back without a word. Clear is the way to no time. Letters that are no time do the same and say so.
- **Limits past midnight** (from 22:00 until 6:00) are not known here: they count as none, and no blade shows them. The browser does know them and refuses the times outside, so the piece can offer 12:00 and the form then sends it back with the browser's own words.
- **When the form refuses a time** a limit is named only if it is the reason. Otherwise it is the browser's sentence or the page's own, from `setCustomValidity`.
- **A time the page sets that is there already** does nothing, so a page may put back every value it hears. A reset always resets.
- **After the browser's Back button** it shows the time that the browser has put back into the field, at once and without a word.
- **Required and empty:** the sign stands behind "Pick a time", where its room is free already. Nothing moves.
- **The place decides what a press is,** not the element under it: a phone gives a touch near a button to that button. The text field still takes its own click, so a test that clicks it and types works.
- **A finger that goes more across than up or down** slides. Otherwise the page scrolls and the time stays, also after a rest. If the phone takes the finger away in the middle of a slide, the old time is back, with one `input` for the form.
- **The minute box moves under the words.** It never cuts one, and the chosen word changes as a whole.
- **Longer words for am and pm** get their room from the figure, and so do the minutes and Clear in a low row.
- **The corners stop** at 0.16 of the open hour's width. Rounder, they would cut what stands at midnight.

Files: `clock.ts` reads and writes times, `state.ts` is what a time may become, `row.ts` is where everything stands and what lies under a
point, `drawing.ts` moves it, `pointer.ts` is the hand, `daylight.ts` the colours of the open hour. The sky
itself is `src/behaviours/sky.ts`.

**Size:** copied by itself 19.4 KB gzipped, with the sky, the mark at the caret and what every moving piece carries. The styles are 3.7 KB. It pays for typing in every common
way, the limits with their words, the form, readable colours for all 1440 minutes, and mouse, finger and keyboard each in their own way.

**Tests:** the stylesheet is read as a browser reads it, so a part that is hidden, faded or in the wrong colour in some state is noticed.

**Size of the row:** right from 240 to 2000px wide and 80 to 600px high, measured at 750 sizes and corners. An hour is narrow in a small row, and a finger corrects
it by the name above. The minutes are at least 24px high. In steps of 5 they are narrow too, so a finger can slide along them.

**Not tried:** a real phone in the hand, a screen reader, touch in WebKit, Firefox. Forced colours were tried in Chromium only.
