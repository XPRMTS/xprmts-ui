# Viewfinder frame

Four corner marks that close in on whatever has your attention, as a camera finds its subject, and then hold still. One set of marks
for a region of the page. When attention moves by pointer, they travel there (by key they leave and appear there, see below): while they travel they stand off from the box, as far as their
speed, and they close in as they slow down. They lie on the subject at the moment they land. After that nothing moves until
attention moves again.

It comes from the studio site, which has it twice: four corners on each link of its nav that close in on hover, and one set of
brackets on its Build page that travels to the layer in hand. This keeps the second idea (one set of marks that travels, so you see
attention move) and the first one's closing in. It leaves the red, the glow, the tag and the lerp that never quite lands.

**What the page gives it.** A region with the class, and links or buttons in it. The piece adds one `aria-hidden` layer with
four marks as the last child, and restyles nothing of the page's own: not its text color, not its links.

```html
<nav class="xpui-viewfinder-frame" data-xpui="viewfinder-frame" aria-label="Library">
  <a href="/pieces" aria-current="page">Pieces</a> <a href="/looks">Looks</a> <a href="/notes">Notes</a>
</nav>
```

**What has the attention, and the newest wins:**

1. A finger pressing a subject. The marks go there after 70 ms, so a page that is scrolled does not light up, and they stay for 150 ms from the touch, so a tap is seen to land.
2. The keyboard focus, when it came by keyboard (the same answer that shows the ring), or a mouse or pen entering a subject. Whichever came last wins: a key takes the marks from a resting mouse, and the next subject the mouse enters takes them back. A mouse that only moves about in the subject it is on takes nothing. Focus that came by mouse is not attention on its own.
3. While the pointer is anywhere in the region, the last subject it entered holds the marks. Crossing the gap between two links does not drop them.
4. Nothing pointed at or focused by key: the region's chosen one, which is `aria-current` (not `false`), `aria-selected="true"`, `aria-pressed="true"`, `aria-checked="true"` or `data-xpui-viewfinder-home`. When the page moves the attribute, the marks follow.
5. No chosen one: the marks go.

**Where they stand.** Two fits, chosen from the subject itself, or asked for with the option `fit` (`data-xpui-fit="words"` or `"edge"`):

- *Words*, for a subject with no fill and no border, such as a link in a nav: 9px to the sides of the words and 6 above and below, never past the subject's own box. They stand inside the hit area and inside where the ring is, so the two never cross.
- *Edge*, for one with a fill or a border: 10px outside its box, which is the ring's 3px offset and 2px width, then 5px of air. Where a piece's ring stands further out, the marks stand 5px outside that ring.

**The ink.** The marks take the subject's own text color, so they are never brighter than the words they frame: "Looks" in `bone-2` gets `bone-2` marks, in dark and in light. The color must show at 3:1 against the ground it stands on, as any UI edge must (the ground is the first solid fill behind the subject, and the canvas where there is none; see-through ink is judged as it lies on it). A color that falls short, or one the piece cannot read, is replaced by the ink of the page's text, which is what the region inherits. The color is the one the subject is going to, not the one it has: a link that is entered starts a transition from `bone-2` to `bone` in the same frame, so the piece reads the end of that transition (`getAnimations()`, the last keyframe) and the marks stand in it at once, and do not dip to `bone-2` and back. That is read once, when the subject is read, and again where the marks land. A parent's fade of color is followed late, not read at its end: when the subject takes its color from a parent that is in the middle of one, the marks can trail it by a few levels for a moment, never in the accent, and they end on the right ink when that transition ends. A fill that the ground is judged on is read at its end when the subject is read, and is heard again only when its transition ends inside the region. A color change outside the region is not heard. Never the accent, which belongs to the ring: a subject drawn in `--xpui-accent` or `--xpui-focus` (the browser is asked what each is, by giving the layer `outline-color: var(...)` for a moment, never its `color`: the marks stand in `currentColor` when nothing is written, and a browser that works the layer's style out for the read starts them on their way to that color and back, one frame of it painted in WebKit; and the layer is `transition: none !important`, so a page that gives every element a transition cannot make the read return the old value) gets the page's text, whatever its contrast. A ground that is in a form the piece does not read (lab, oklch, a `color-mix` in oklab as Chrome reports it) is not taken for clear: the ground is not known, so the marks take the page's text and no guess. A look or a scheme that changes (`data-xpui-look` or `data-xpui-ground` anywhere on the page, or `prefers-color-scheme`) reads the color again.

**The shape.** Each mark takes the subject's corner shape (square on words, rounded where the subject is rounded) with a straight arm of up to 12px, and at most 30% of the shorter side, but never more than 40% of it, so the top and bottom marks stay apart on a 14px inline link. The weight, two sides of each, is the stylesheet's: `max(var(--xpui-focus-width), 2px)`, the ring's own width and never under 2px, because the token is 0 while the focus came by mouse (the ring is taken away then, the marks are not). The one named exception in the style lint is for these marks.

**The movement.** Position, size and corner are on `springs.turn`, from where they are, at the speed they have, until less than half a pixel is left. The stand-off while they travel is the speed times 0.012, at most 8px: zero at the start, largest a third of the way, zero again when they land, so nothing jumps and an interrupted travel stays smooth. Appearing from nothing, or by key, they start up to 12px wide and see-through, and close in as they turn solid. Going, they open out 10px and fade on `springs.touch`. A page that runs faster or slower takes them with it.

**At rest it costs nothing:** no ticker, no CSS animation, no listener that runs per frame. Measuring happens once for each change of subject. A `ResizeObserver` on the region and the subject keeps the marks on a subject that changes size by itself, and so does a scroll inside the region. When the page changes inside the region (a link added or taken away, a chosen one moved) the marks are measured again, so a region that keeps its size, with a link added before the chosen one, still has them on the chosen one. A subject that moves with no change of the region's size or content (the page's own class, say) is not seen, until the marks go to something else.

**Nothing outside its area.** The layer is cut off at the region's padding box, and where there is less room than the stand-off, the marks stand off less, the same on both sides of an axis. A region that scrolls itself (`overflow: auto`, `scroll` or `hidden`) is handled: the layer is as large as the whole scroll area and scrolls with the content, so the marks stay on their subject as it is scrolled, with no work at each scroll. Also written from right to left. A region that does not scroll is cut off at its padding box, whatever its content reaches. `room` (`--xpui-viewfinder-frame-room`, 12px, 10 to 32px) is the region's padding: more of it shows more of the closing in at the edges.

**From a script.** `mount(region)` gives `{ show(element), reset(), subject() }`. `show` puts the marks on an element of the region as the script's own attention, below the pointer and the keyboard, and `reset()` gives them back. The option `targets` is a selector for what can be framed: links, buttons that are not disabled, fields, anything with a `tabindex` other than -1, tabs, menu items, options, radios, and `data-xpui-viewfinder-target`. It is also read from `data-xpui-targets`.

- **Reduced motion:** no travel, no standing off, no fading. The marks are on the new subject in the first frame and gone in the first frame. It still follows the pointer, the keyboard and the chosen one.
- **Forced colors:** the marks are `CanvasText`, and the ring stays `Highlight`, so the two still differ. An empty fill is read by its alpha (Chrome reports it as white with no alpha, not black), so a bare link is still on its words.
- **Without JavaScript** nothing is drawn: the links are complete, and the page's own sign of the chosen one is the only sign.
- **On paper** the layer is left out.
- It says nothing and changes nothing: no events, no focus moved, nothing announced, no press taken. A mark may pass over a neighbor's words while it travels, for about 50 to 100 ms, and never rests there. The ring is another matter: it never has the marks over it. A move by key (the new subject shows its ring at once) makes no travel: the marks leave the old subject at once, and appear standing wide at the new one, then close in and land. Standing wide stays out of the ring: on a subject with an edge they are 10px out or more (the ring is 3px out and 2px wide, 5px of air beyond), on words they stay inside the subject's box, as far out as the box and the ring's offset (read from the computed style) allow. A pointer move still travels, unless the subject it enters shows a ring: then it is treated as a key move. At rest the marks never touch the ring, and they never overshoot (the spring is critically damped).
- **Shadow DOM:** a region inside a shadow root works. What is inside a shadow root that sits in the region is not framed on its own: the page is told the host, not what is inside it, so the marks can stand on the host and no deeper, and keyboard focus inside it gives none. Put the region inside the shadow root to frame what is there.

**Size** (KB is 1000 bytes, minified and gzipped): the script is 3.6 KB alone and 6.7 KB with the 3.2 KB that it shares with other pieces. The styles are 0.7 KB.
