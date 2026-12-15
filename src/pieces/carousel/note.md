# Carousel

A row of pictures of different shapes. The one in the middle is large. A picture that leaves the middle is not cut off: past the
edge of the opening it goes on small, behind the same straight edge, so the whole row is always there, large in the middle and small
on both sides. Between two rests the opening widens so both pictures stay pictures, never strips.

It is moved by hand and never by itself. The row underneath is real scrolling.

- Mouse or pen: the row follows the hand exactly. Let go and it glides to rest on a whole picture, never past it and back. A quick
  throw goes further. A pull never follows a link. Press a small one to bring it into the middle.
- Finger: the browser's own sideways scrolling, then the same glide to a whole picture. A finger that catches it on its way holds it.
  Scrolling up and down with a thumb scrolls the page and changes nothing in the row.
- Wheel: up and down scroll the page. Sideways, or with Shift, it moves the row one picture for each notch.
- Keyboard: Tab to the row, then Left and Right, Home and End. Then Tab to Back and Next. Where the pictures are links, only the
  one in the middle is a stop of Tab (roving tabindex), and when keys or the page move the row while a picture has the focus, the
  focus goes along to the new one without scrolling anything. So Enter always opens the picture the ring frames. A picture
  without a link takes the focus to the row, and its name is said. At the first and last picture they say
  First and Last in the second ink, and keep their place and size.
- Screen reader: the row is read as "Prints, carousel" (the `label`), once. Each picture is read by its title and place, as in
  "Harbor 2 of 8", a linked one by its link alone. The new one is said once, politely, after Back, Next or a key; when the focus
  goes along to its link, the link is what is read. The pictures need no words of their own.
- Less movement: it stands on the new picture at once. Right to left: it starts on the right, and Left goes on.
- Without JavaScript it is a plain scrolling row with each title under its picture. A row the page scrolled before the script
  came stays on the picture that was in view (at its end, on the last one; a picture that has the focus, on that one), and the
  page hears no change for it. Taken down with `destroy()` and mounted again, it stands on the picture it was on, or on the one it
  was gliding to, at once and with no change event.
- Nothing in it: it says "Nothing here yet". One picture: Back and Next both rest.

`carouselInside(works, words)` takes for each picture `title`, `width` and `height` (only the shape counts), `work` (an `img`, an
`svg` or anything that fills its box) and an optional `href`. `words` takes `label` and may change `back`, `next`, `first`, `last`,
`none` and `count(at, of)`.

Listen for `xpui-carousel-change` on the root: `detail.index` is the picture that came to rest, 0 for the first. The handle's
`go(i)` glides there, `go(i, "at once")` puts it there, and `at()` says which one stands in the middle. While a hand holds the
row the root has `data-xpui-held`.

The height (`--xpui-carousel-tall`, 140 to 420 px, 200 by default) is the row's: the tallest picture fills it, the others cover
about the same area, and the size never changes while it moves. `small` (0.14 to 0.4) is the size of the small ones. Every picture keeps its shape.
Back and Next follow corners. The row follows spacing, speed and accent. The eight prints of the example are drawn here in three tones and the accent.

The script is 4.3 KB on its own and 9.8 KB with shared code and the button, minified and gzipped. The stylesheet is 1.7 KB gzipped.
