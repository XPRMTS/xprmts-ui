A day to pick a time from: 24 blades, and one open place in the light of its minute, with the minutes inside. Design: the time picker's note in the feature folder.

It stands on a native `<input type="time">`, which stays the field of the form: `name`, `value`, `min`, `max`, `step` (in seconds,
as HTML has it), `required`, `disabled`, `readonly` and a reset are the browser's own, and a page may change them while the piece is mounted.

- **Without JavaScript:** that field, with its label. Same name, same value.
- **Pattern:** WAI-ARIA slider, beside a text field and two toggle buttons for am and pm, in a group named by the label.
- **Events:** the field's own `input` all the way and one `change` at the end. Both bubble, so listen on the piece or on the form.
- **From code:** `get()`, `set("14:00")`, `set("")` and `reset()`. They tell nobody.
- **Words:** the label is in the markup. The others are attributes: `data-xpui-hint`, `-am`, `-pm`, `-clear`, `-none`, `-typing`, `-earliest`, `-latest`, `-nonsense`, `-needed`.
- A page that writes to the field itself also sends `input`, or the piece doesn't know.

What was decided:
- **Steps** count from midnight, not from `min` as the browser's own do: from 8:10 in quarters is 8:15. A `step` the page changes is followed, and while the piece is mounted the field itself has `step="any"`, so a typed 2:47 is never refused for it.
- **The arrow keys** go from quarter to quarter, also where the steps are 5 minutes. A finer time is slid, pressed or typed.
- **A time from the page that is outside the limits** stays, and the form calls it invalid. One that a person asks for becomes the limit, and mouse, thumb and key are told the same.
- **Typed without am or pm** it stays in its half of the day. Where the limits leave one half only, it is that one: "2" from 8:00 to 18:00 is 2 pm. Whoever has pressed am or pm is taken at their word.
- **An emptied text** puts the old time back without a word. Clear is the way to no time. Letters that are no time do the same and say so.
- **Limits past midnight** (from 22:00 until 6:00) are not known here: they count as none, and no blade shows them. The browser does know them and refuses the times outside, so the piece can offer 12:00 and the form then sends it back with the browser's own words.
- **When the form refuses a time** a limit is named only if it is the reason. Otherwise it is the browser's sentence or the page's own, from `setCustomValidity`.
- **A time the page sets that is there already** does nothing, so a page may put back every value it hears. A reset always resets.
- **Required and empty:** the sign stands behind "Pick a time", where its room is free already. Nothing moves.
- **The place decides what a press is,** not the element under it: a phone gives a touch near a button to that button. The text field still takes its own click, so a test that clicks it and types works.
- **A finger that goes more across than up or down** slides. Otherwise the page scrolls and the time stays, also after a rest. If the phone takes the finger away in the middle of a slide, the old time is back, with one `input` for the form.
- **The minute box moves under the words.** It never cuts one, and the chosen word changes as a whole.
- **Longer words for am and pm** get their room from the figure, which is never nearer than 8px.

Files: `clock.ts` reads and writes times, `state.ts` is what a time may become, `row.ts` is where everything stands and what lies under a
point, `drawing.ts` moves it, `pointer.ts` is the hand, `daylight.ts` the colours.

**Size:** 12.3 KB gzipped. 3.1 KB of that is what every moving piece carries, and 9.2 KB is this one's own. It pays for typing in every common
way, the limits with their words, the form, readable colours for all 1440 minutes, and mouse, finger and keyboard each in their own way.

**Tests:** the stylesheet is read as a browser reads it, so a part that is hidden, faded or in the wrong colour in some state is noticed.

**Width:** right from 256px. There an hour is 6px wide, and a finger corrects it by the name above.

**Not tried:** a real phone in the hand, a screen reader, touch in WebKit. Forced colours were tried in Chromium only.
