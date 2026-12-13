# Cursor caption

Your real pointer stays. A small tag beside it says what a press will do: View, Play, Drag, Close. The tag is a tiny Slice block:
a plate with the word, and the accent slice cut off the end that faces the pointer, 3px away. While you point at something the
cut stands open. Press, and the cut closes: the slice lies over the plate's edge and the two are one block until you let go. The
slice always faces the pointer, so near the right edge the tag stands on the pointer's left, turned around.

It comes from the cursor chip on tetraxp, written again here in the Slice look.

## What the page gives it

```html
<div class="xpui-cursor-caption" data-xpui="cursor-caption"> … </div>
<a href="/work/1" data-xpui-caption="View">…</a>
<button type="button" data-xpui-caption="Play" aria-label="Play">…</button>
<button type="button" data-xpui-caption="none">…</button>
```

```js
XPUI.cursorCaption.mount(document.body);                       // the area it serves: usually the page
XPUI.cursorCaption.mount(card, { keep: "root" });              // stays inside this box
XPUI.cursorCaption.mount(document.body, { cursorSize: 64 });   // the pointer was made larger in the system's settings
```

- `data-xpui-caption="View"` goes on anything inside the root. The nearest one wins, so a whole card can say "View" while its
  button says "Play". `"none"` or an empty one takes a part out. Words: a verb or two, sentence case, short: "View", "Play",
  "Drag", "Close", "Open in a new tab".
- A press that changes what a thing does (Play, then Pause) changes the attribute, and the tag reads it again at once. It also
  reads again after a click and when the page scrolls.
- A root inside another root has its own tag, and the outer one leaves its things alone.
- `keep`: `"screen"` (the default) or `"root"`, the box the tag stays inside. It never goes nearer than 8px to the edge of that box
  or to a scrollbar.
- `cursorSize`: the box of the system's pointer in px, 32 by default. A page can't ask the system how large its pointer is, so
  where someone has made it larger the page says so, and the tag keeps clear in the same measure: at 64px it stands 40px from
  the pointer instead of 20.
- It tells the page nothing: no events.

## Where it is, and what it never does

The tag goes with the pointer in the same frame, with no spring on its place. Moving toward the tag, it keeps ahead by speed x
32ms, at most 48px, so the real cursor, which the screen draws a frame or two ahead of any page, never runs into it. The lead runs
back to nothing when the pointer slows. At the right edge the tag is never drawn where it does not fit: it is gone at once on that
side and grows out of its slice on the other. With room again on the right (24px more than it needs) it shuts into its slice,
the slice goes over, and the plate grows out again. It never travels across the pointer. Up and down it only slides, to stay inside.

It never hides or replaces the system's pointer, never covers it (it stays out of the box from 8px left of the hot spot to 14px
right, and from 2px above to 24px below, which holds the arrow and the pointing hand), never leaves the screen, never runs a
frame while the pointer is still, and never speaks.

## Only for a mouse

It works where the main pointer is a mouse or a trackpad: `(hover: hover) and (pointer: fine)`. Without that it adds no listener
and makes no element. When that changes, as when a mouse is plugged in, it starts or stops. On a laptop with a touch screen every
event is checked as well: only a mouse moves it, and a finger takes the tag away at once. A pen gets none: most pens don't hover,
and the tip covers what is under it.

**Nothing on keyboard focus, on purpose.** The tag helps a pointer, where the eye already is. A keyboard user has the focus ring,
and the control carries its own name, which a screen reader reads. Any key but Shift, Control, Alt or Meta alone takes the tag
away, so it never says "Play" over one thing while the focus is on another. It comes back with the next move of the pointer. A
disabled control (`:disabled`, `aria-disabled="true"`) gets no tag: a press would do nothing.

## For everyone

- **Hidden from assistive technology:** the tag is `aria-hidden="true"`, and it is never the name. Give every control a name of its
  own, `aria-label` or its words. In the sample the four things are pictures: they stand for yours, are not controls and do nothing.
- **Reduced motion:** the tag is whole in its first frame, and the word still changes and the cut still closes on a press. The
  lead stays, because it is a place, not a travel.
- **Forced colors:** the plate in `Canvas` with a 1px `CanvasText` edge, the slice in `Highlight`, no shadow.
- **More contrast:** the plate's edge is `edge`.
- **Without JavaScript** the sample shows the tag at rest beside its picture, still, and nothing else happens. On a phone the same.
- It takes color from nothing but the accent, and the word is in `bone` on `surface`.

## The sample

The sample is the piece's markup: four quiet things in a row (a flat picture, Play, a grip, Close), and beside the picture the tag
at rest, "View". It moves nothing by itself, so there is no drawn pointer in it that could pass for a stuck cursor. A real
pointer in the box brings the tag alive and the one at rest fades out; it comes back when the pointer has left. The sample is
330 x 102px, and the tag stays inside it with "Its box".

## How it is made

The tag is in the top layer (`popover="manual"`, shown again each time it comes), as the tooltip's plate is, so a transformed or
clipped ancestor and a modal dialog can't hold it. Its place is in screen pixels, from `clientX` and `clientY`. The target is
found from the event's own path, through shadow hosts. Per frame, while the pointer moves: one frame callback, three style writes
on one element (its place, the cut, the plate's width), no reads of layout. The width is measured once for each word. When the
pointer rests the frames stop. The geometry is a pure file (`where.ts`) that the tests sweep over a whole screen.

**Not proven:** how it feels with a real mouse on a large screen (a headless browser has no system cursor, so how far the tag keeps
ahead of the real one can only be felt), Firefox, a screen inside an iframe or a shadow root in a real browser.

**Size:** the script is 2.9 KB alone and 6.3 KB with the 3.3 KB that it shares with other pieces, minified and gzipped. The styles
are 1.1 KB.
