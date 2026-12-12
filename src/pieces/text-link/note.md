# Text link

The line under the words is a cut that is closed. Point at it and it parts there: a small piece stands up under the pointer and
follows along. Press it, and that piece opens into a block under the words, which change colour exactly at its edge. Let go,
and the block runs off at the end of the words, the way the link is going.

| `place` | At rest | Under a pointer |
| --- | --- | --- |
| `sentence` | The type of the text around it, a little heavier, as tall as its line | The line parts |
| `alone` | 44px tall for a finger | The line stays whole and runs on into an arrow |

**Over several lines** it stays one link. Only the line under the pointer parts. A press raises a block on every line at once:
the one under the finger opens from there, the others rise over their whole width. Between two blocks there are 3px of ground.
Nothing in the text around it moves, and the words break where they did.

**A short tap** still shows the whole block, for about a tenth of a second, before it runs off. The browser follows the link at
once; nothing waits for it. Slide off, or begin to scroll, and the blocks sink back where they stand.

It is a native `a` (WAI-ARIA link pattern). `textLinkMarkup(root, { words, href, leads })` from `markup.ts` writes it, and
`words` may hold a `code` or an `em`. `leads="away"` keeps its arrow at rest and adds "leaves this site" for a screen reader.
The arrow never stands on a line of its own. Mount the link, or one element around a single link.

- **How it is drawn.** At the first touch the module asks the browser where it broke the words, and lays a copy of each line,
  hidden from a screen reader, over the link. It goes when the link is whole again, so nothing is there or runs at rest.
- **Keyboard:** the ring goes round all lines together. Enter opens the block from the first word.
- **Reduced motion:** the blocks are there at once and gone at once.
- **Forced colours:** the system's link colour and an underline, and no blocks.
- **Without JavaScript:** the line, the ring, the arrow, and a block on every line while it is pressed.
- A block goes a quarter of the type past its words, 5px at most: at 16px a space is too narrow for 5px. Text set closer than a line
  height of 1.4 has less than 3px between two blocks, because a block always covers its own letters.
- The light on the block is kept weak enough for the words over it to stay at 4.5:1.
