# Text link

The line under the words is always whole. Under a pointer it grows a little thicker. Press, and a block rises out of it behind
the words, on every line at once, and sinks again when you let go. Nothing follows the pointer, and nothing in the text moves.

| `place` | At rest | Under a pointer |
| --- | --- | --- |
| `sentence` | The type of the text around it, a little heavier, as tall as its line | The line grows |
| `alone` | 44px tall for a finger | The line grows, and an arrow comes after it. Where nothing can hover, the arrow is always there |

**Over several lines** it stays one link. The line grows and the block rises on all of them together, and the blocks of two lines
meet without ground between them.

**A short tap** still shows the block, for 150ms. The browser follows the link at once; nothing waits for it. Slide off, or begin
to scroll, and it sinks.

It is a native `a` (WAI-ARIA link pattern). `textLinkMarkup(root, { words, href, leads })` from `markup.ts` writes it, and
`words` may hold a `code` or an `em`. `leads="away"` keeps its arrow at rest and adds "leaves this site" for a screen reader.
The arrow never stands on a line of its own. Mount the link, or one element around a single link.

- **How it is drawn.** Line and block are two backgrounds of the words, and the stylesheet eases them. The script only says when the
  link is pressed, for Enter and for a tap that is too short to be seen.
- **Keyboard:** the ring goes round all lines together. Enter raises the block.
- **Reduced motion:** line and block change at once.
- **Forced colours:** the system's link colour and an underline, and no blocks.
- **Without JavaScript:** the line, the ring, the arrow, and a block on every line while it is pressed.
- **The block** goes 1px past the words, and 2px in a heading, so it stays off a comma or a bracket beside them. It takes
  no room.
- **In larger type** the line and the block grow with the type.
- **Corners and spacing** of the page change nothing here: the block meets the one on the next line, and the link has no distance of its
  own. It follows accent and speed.
- **Visited links** look like the others, on purpose: a second colour would read as a second kind of link. Where it helps to see
  what was read, as in a list of results, give `.xpui-text-link:visited` a colour of your own.
- **Weight:** 500 in a sentence. A typeface that has only 400 and 700 shows it at 400, and the line alone marks the link. In text that
  a class makes bold, give the link `font-weight: inherit`, as it has in headings and in `strong`.
- **Copied text** has the words only, not the arrow or "leaves this site".

To show it without a pointer, as in a tour of a page, `XPUI.textLink.mount(link)` gives `point()` and `point(false)`, `press()`,
`release()` and `reset()`. None of them follows the link.

**Size:** the script is 0.4 KB alone and 2.3 KB with the 2.0 KB that it shares with other pieces, minified and gzipped. The styles are 1.5 KB.
