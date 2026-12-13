# Text link

The line under the words is always whole. Where a mouse points, it swells like a drop on a thread, follows the pointer with a
little weight, and flows back when you leave. Press, and a block rises out of the line behind the words, on every line at once, and
sinks again when you let go. Nothing in the text moves, and nothing ever lies over a letter.

| `place` | At rest | Under a pointer |
| --- | --- | --- |
| `sentence` | The type of the text around it, a little heavier, as tall as its line | The line swells where you point |
| `alone` | 44px tall for a finger | The same, and an arrow comes after it. Where nothing can hover, the arrow is always there |

**The swelling** is 7.5px thick and 92px wide at 16px type, so it shows on both sides of the hand. It is round at the bottom and
runs out so softly into the line that there is no place where it begins. While it is there the rest of the line is half as thick, 1px
instead of 2, and the line's upper edge never moves. It runs out before the ends of the line, and it keeps off the letters below: at a line height of 1.5 it
is 4.6px thick. In a heading set so tight that the line already meets the next one, it only keeps the line's full thickness while
the rest is thin. In larger type it is larger, and on a link under about 90px it is narrower.

**Over several lines** it stays one link. Only the line you point at swells. Go to the next, and one sinks while the other grows. A
press shows on all of them together, and the blocks of two lines meet without ground between them.

**A short tap** still shows the block, for 150ms. The browser follows the link at once; nothing waits for it. Slide off, or begin
to scroll, and it sinks.

It is a native `a` (WAI-ARIA link pattern). `textLinkMarkup(root, { words, href, leads })` from `markup.ts` writes it, and
`words` may hold a `code` or an `em`. `leads="away"` keeps its arrow at rest and adds "leaves this site" for a screen reader.
The arrow never stands on a line of its own. Mount the link, or one element around a single link.

- **How it is drawn.** Line and block are two backgrounds of the words, and the stylesheet eases them. While someone points, the
  script draws the line itself, with the swelling in it, as one shape on a small canvas behind the words: every pixel gets exactly
  the share of color that the shape covers of it (`drop.ts`). It begins and ends on the pixels of the plain line. It measures the
  link when a pointer comes, when its words or the text around it change, when the block around it gets another size, after a
  scroll or a new window size, and otherwise at most once a second. At rest nothing of it is in the page, and nothing runs or
  watches.
- **Keyboard:** the ring goes round all lines together, and nothing swells. Enter raises the block.
- **Touch:** nothing swells, and nothing stays after a tap.
- **Reduced motion:** the whole line gets half as thick again, at once. So it does in a link that stands at an angle.
- **Forced colors:** the system's link color and an underline, and no blocks.
- **Without JavaScript:** the line, half as thick again under a pointer, the ring, the arrow, and a block on every line
  while it is pressed.
- **The block** goes 1px past the words, and 2px in a heading, so it stays off a comma or a bracket beside them. It takes
  no room.
- **In larger type** the line and the block grow with the type.
- **Corners and spacing** of the page change nothing here: the block meets the one on the next line, and the link has no distance of its
  own. It follows accent and speed.
- **Visited links** look like the others, on purpose: a second color would read as a second kind of link. Where it helps to see
  what was read, as in a list of results, give `.xpui-text-link:visited` a color of your own.
- **Weight:** 500 in a sentence. A typeface that has only 400 and 700 shows it at 400, and the line alone marks the link. In text that
  a class makes bold, give the link `font-weight: inherit`, as it has in headings and in `strong`.
- **Copied text** has the words only, not the arrow or "leaves this site".

To show it without a pointer, as in a tour of a page, `XPUI.textLink.mount(link)` gives `point(0.3)`, which is how far along the
first line, `point(false)`, `press()`, `release()` and `reset()`. None of them follows the link.

**Size:** the script is 7.7 KB, and 3.7 KB of that it shares with other pieces, minified and gzipped. The styles are 1.7 KB.
