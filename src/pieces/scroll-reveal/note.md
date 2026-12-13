# Scroll reveal

Content that comes in at the bottom of the screen comes up out of the dark: its light rises first, and it settles a short way higher, where it belongs. It happens once for each part. On a dark ground it is a scene coming up from black, on a light one it comes up out of the paper.

What sets it apart from a reveal that hides the page until its script has run:

- **Nothing is hidden by the stylesheet alone.** When the script runs, it asks the browser where each part is and dims only the parts that lie wholly below the screen. What is on screen, above it, or beside it (a sideways row) stays as written. If the script fails, the page is as written. If it comes late, only what is still below is dimmed.
- **What you jump to is simply there.** A part that comes into view already past the line (a link to a section, find in page) appears at once, with no motion.
- **Light first, travel after.** The light comes up over `time-base` with `ease-out`, so the words can be read after about 150 ms. The rise settles over `time-reveal` with `ease-cine`. Both follow the page's speed setting.
- **Nothing is left in the dark at the end of a page.** A part too low to cross the line rises when it is whole in view, or after 450 ms when it is not.
- **Parts that arrive together rise in reading order**, top to bottom and then start to end (right to left on a right-to-left page), a twelfth of `time-reveal` apart, at most four steps.

## What the page gives it

```html
<section class="xpui-scroll-reveal">   <!-- each child is a part, and rises on its own -->
  <h2>…</h2><p>…</p><ul>…</ul>
</section>
<section class="xpui-scroll-reveal" data-xpui-parts="self">…</section>   <!-- the whole block is one part -->
```

- **Parts:** `children` (the default) or `self`, the option `parts`, written as `data-xpui-parts`.
- **Travel:** `--xpui-scroll-reveal-travel`, 22px by default. It is written as a plain `22px`, the same number as the `travel` token, so it does not follow a look that changes that token: set it on the root to change it. A part moves `min(travel, 40% of its own height)`, so a line of text moves a few pixels and a panel the whole travel. Set it on the root, not on a parent: the root's own value comes first.
- **Inside a surface**, give the root `data-xpui-surface="true"` (the "Inside a card" preset, or "Inside a surface" in the settings). While a part rises it is drawn up to its travel below its place, and a surface with less room under it would show it past its edge. With the mark, the travel is 16px at most (`--xpui-scroll-reveal-room`, which is `min(space-3, 16px)`, so a spacing setting above 100% does not raise it), whatever the travel is set to. The start page card has 18px of padding and a 1px line, and nothing is drawn past its outer edge in any frame. The library's demo sets the mark while it plays. Where a surface has less than 16px under its parts, set `--xpui-scroll-reveal-room` on the root yourself.
- **Children added later** (more results, a list that grows) follow the same rule: they wait only if they arrive below the screen. Only the root's own children are watched, never what is deeper.
- **A panel that scrolls by itself** (`overflow: auto`) is not watched for its own scroll: the line is the window's, so a part inside it that is below the panel's edge but inside the window shows at once, without motion.
- A part that has its own `translate`, `opacity` or `transition` should have a wrapper: while it rises, this piece sets `transition` on it.

## What it does

| State | What you see | Where it is written |
| --- | --- | --- |
| none | The part as the page wrote it. This is the only state without the script | no attribute |
| `waiting` | Dark, and a short way down. Only parts wholly below the screen | `data-xpui-reveal="waiting"` |
| `rising` | The light comes up and the part settles | `data-xpui-reveal="rising"`, and `--xpui-scroll-reveal-order` for its place in a group |
| none again | Nothing changes: the attribute and the property are gone | |

The line a part rises at is 10% of the screen above its bottom. A part that waits and is carried above the screen (by a script, or the page moving it) is shown at once. A part the page moves inside the root is not watched again: one that has risen never waits again, and one that was waiting is shown for good. After a part has risen it is no longer watched, so scrolling up and down again does nothing. Once the rise has started it runs by time: scrolling on, stopping or scrolling back changes nothing about it, on any device.

## Without a mouse, with assistive technology

- **Keyboard:** the piece adds no focus stop and no role. A part that receives focus while it waits (Tab reaches a link inside it) is there at once.
- **Touch:** nothing follows the finger. A flick that brings a part past the line in one go shows it at once, and a slow drag shows it rising by time.
- **Screen readers:** the parts stay in the page and in the accessibility tree, in their reading order, the whole time. The piece dims with opacity only: never `aria-hidden`, `hidden`, `display` or `visibility`.
- **Reduced motion** (the system setting, `still` on the html element, or `data-xpui-motion="reduced"`): the script marks nothing, and the stylesheet is tied to the `--xpui-motion` token besides, so even a part marked by hand stays in place. Switched on while the page is open, everything that waits or rises is there at once.
- **Forced colors:** it draws no color, line or shadow of its own. Content keeps the system's colors while it rises.
- **On paper** everything is there.
- **Without JavaScript** the page is as written, and so it is where the script is late or fails.

## What it never does

- Hide anything before its script has run, or anything that was on screen, above it or beside it.
- Tie anything to the scroll position. It adds no scroll, wheel or touch listener, uses no `animation-timeline` and asks for no animation frame. It reads no layout: positions come with the reports of two `IntersectionObserver`s, one for the bottom edge of the screen and one for the line above it. Each report sets or removes one attribute.
- Change layout: only `opacity` and `translate` change, and no `will-change` is set at rest.
- Run twice for one part, or fade a part out when you scroll away.
- Touch a part's own `transform`, `scale` or `rotate`.

The part's rise has no `transitionend` to wait for when a page is hidden or a part is taken away, so it ends on its own after the longest time it can take (`time-reveal` and four steps, plus 200 ms). It reads that time from the page each time parts start to rise, so a slower speed setting is never cut short.

The sample the library shows (a title, a line and two rows, `Harbor loop`) is only there to have something to show: any content works the same way.

**Size:** the script is 1.2 KB alone and 3.7 KB with the 2.5 KB that it shares with other pieces, minified and gzipped. The styles are 0.6 KB.
