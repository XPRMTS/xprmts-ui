# Steady phone height

A full-height section on a phone is as tall as the screen was when the page opened, and it stays that tall while the browser's bar
slides in and out, so the row under your thumb never moves. Only turning the phone gives it a new height. It has no look and no
movement of its own: it is a number the page builds on.

**Checked in emulation only; try it on a real phone before a site uses it.** The browser's bar was modeled by changing the window's
height with its width held, in WebKit (iPhone 15 Pro Max) and Chromium (Pixel 7). Emulation cannot slide a real bar.

It comes from tetraxp's `VIEWPORT_LOCK_SCRIPT` (`--app-h` in pixels at load, changed only when the phone turns) and from the
XPRMTS theme's lock before it. It is rewritten, not pasted: it reads the small viewport (`100svh`) and not `innerHeight`, so the
number it writes is the number CSS already had, and on a desktop it does nothing at all.

```html
<section class="xpui-steady-phone-height" data-xpui="steady-phone-height">…</section>
```

| Parameter | What it does |
| --- | --- |
| Fill: `least` (default), `exact` or `cover` | `least`: at least one screen, taller if what is inside needs it. `exact`: one screen. `cover`: a backdrop that is fixed and has to reach the bottom also when the bar is gone: the screen's own height on a phone |
| Share: 0.5 to 1, step 0.05 | The section is that share of a screen. 1 is a whole one |
| Room: 0 to 160px, step 4 | Taken off for a bar of the page's own, such as a header that stays |
| Shows: `section` (default) or `card` | The section, or the picture on the library's start page (below). The picture is not for a page of yours |

Two variables are written on `:root` on a phone, for any rule on your page: `--xpui-steady-h` and `--xpui-steady-cover`. Read them
with CSS's own number behind them, so a page with no script still has a screen:

```css
.hero { height: var(--xpui-steady-h, 100svh); }
.backdrop { height: var(--xpui-steady-cover, 100lvh); }
```

One lock for each page, shared by every section that mounts it. The last `destroy()` takes away its listeners, its timers and its
stylesheet. `mount(root)` gives `{ state(), height() }`: `locked` and the number in px on a phone; `css` on a phone where nothing is
written (no height read yet, or the page refuses the write), so `100svh` stands and `height()` is nothing; `desktop` and nothing elsewhere.

## What you see

Nothing of its own. A section with the class is one screen tall, or at least one screen, or a share of one, and keeps that height.
Scroll on a phone and the bar slides away: the section, everything under it and the page's total height stay where they were, and
more of the next section comes into view.

## What moves, and when

Nothing moves. What changes, and when:

| Moment | What happens |
| --- | --- |
| No script yet, or none at all | CSS: `100svh` (`100vh` where svh is unknown). A browser that follows the spec holds svh while the bar slides |
| The script arrives (phones) | It reads the small viewport once, in px, exactly as `100svh` lays out, and writes it. It is the same number, so nothing moves (0 px in both models) |
| The bar hides or shows | A `resize` with the same width and a height within 120px of where it was last read: one comparison, no read, no write |
| The window changes height by more than 120px, width the same | Split screen, a divider dragged, Stage Manager, a Chromebook in tablet mode: no bar is that big, so it is a real resize. Read 60 ms after, and again after every further resize until a second has passed without one, so a divider dragged slowly is read to its end |
| The same, while a field has the focus | A keyboard that shrinks the page: not read. One read 400 ms after the field lets go |
| The page was opened while hidden | There is no height yet, and any resize reads, until there is one |
| The phone turns | Read at 60 ms and at 500 ms. For 1 second after, a resize reads again once (the bar settles after a turn). The window hears `xpui-steady-height` when the number changed, with `{ height, why }`, so code that measured the section can measure again |
| A turn with the keyboard up | The same reads, and one more 400 ms after the field lets go, because where a keyboard shrinks the whole page a read made under it is too short. Moving to another field waits again, and nothing is written while the next field has the keyboard. Measured again when the field loses focus |
| The keyboard opens, with no turn | Not read, nor are the resizes it causes (a field has the focus: a field inside a shadow root or a frame counts). On iOS and in current Chrome the keyboard only shrinks what can be seen, and the layout stays. Where it shrinks the page, the section keeps its height |
| A desktop (a fine pointer that can hover) | No script work at all: `100svh` is the window and follows a resize in CSS |

A read under 320px (200px on a phone on its side, from 480px wide) is a size passing through, such as a page made while hidden, and is not written.

**Why 120px.** The browser's bar changed the window's height by 89px in the iPhone 15 Pro Max model (739 to 828) and 56px in the Pixel 7 model (839 to 895). 120px is a third more than the larger. It is argued from those two, not measured on a real Safari or Chrome.

| State | `--xpui-steady-h` |
| --- | --- |
| A phone | The small viewport at load, in px |
| A phone, turned | The new small viewport after the turn |
| A desktop | `100svh`, live |
| No script | `100svh`, live; `100vh` where svh is unknown |
| Less movement, forced colors, print | The same: it is a height, not a movement |

## Keys and touch

None. The piece itself listens for no scroll, wheel, touch, pointer or key, takes no focus and says nothing. It asks the browser
for `resize`, `orientationchange` and the screen's `change`, and, while a field has the keyboard after a window change, for a `focusout`.

Beneath it is the runtime every piece shares, which adds what it adds to all of them: a passive press and focus listener on the
section until the first press, then a press, focus and keydown listener on the page and a blur listener on the window (they say
whether the focus came by keyboard, for the ring), a watch on the html element's `class` and on the motion attribute, and the
reduced-motion query. None of that runs for a scroll or for the bar.

## What it never does

It never takes over a scroll, never fixes the body, never sets `overflow` on the page or changes its overscroll. It asks for no
frame callback, and has no timer except the reads after a turn (60 and 500 ms), the settle read after a resize (60 ms), the timer that closes the second after a turn or a big resize, and the read after a field lets go (400 ms). It never reads on a height
alone, and never writes when the number did not change. What it writes is `:root:root{…}` in one constructable stylesheet that it adds to the page, and not an inline style on the html
element: a framework that rebuilds that element wipes an inline style, and `:root:root` wins over the stylesheet whatever order the
sheets load in. A constructable stylesheet is not blocked by a strict Content Security Policy (`style-src` without `unsafe-inline`),
which a `<style>` element is. A browser without them gets one `<style>` element in the head instead, and if the page refuses that,
nothing is claimed: the state is `css`, `height()` is nothing, no event is sent, and it is not tried again.

## The start page's card

`view: "card"` (the preset "Start page card") is the library's own card: a stage 188px high, cut down the middle with the family's
open cut (3px gap, 2px corners at the cut, the outside corner elsewhere). Its two halves are the same phone page drawn small: the
full-height section in the second fill, ending in a line in the accent, with the next row under it. In the left half the browser's
bar stands over the foot and covers that row; in the right half the bar is gone and the row shows. The line is at the same height
in both halves. The row's words are the card's one real line. The card is a picture: it measures nothing, listens to nothing and
says nothing, and nothing loops.

A real pointer (mouse or pen) on the stage swaps the bars: the left one slides down and out, the right one slides up and in, on the
touch spring from the tokens, and when the pointer leaves they swap back. The section and the line never move, also in the middle
of a swap. A finger and the keyboard get the card at rest. Less movement: the swap lands at once. Forced colors: outlines and
system colors, the line in Highlight. Mirrored by itself on a right-to-left page. `demo.ts` is all "none": the card is not
played, it is hovered.

## Cost

Per frame and per scroll: none (0 frame callbacks asked for by the piece's script, and 0 scroll, wheel or touch listeners, counted
in both models). A bar sliding costs one comparison of a width and a height per resize event: 12 resizes in a scroll down and back were 0 reads
and 0 writes in WebKit and in Chromium. A turn cost three reads in both models (the two after the turn and one for the bar
settling), each of which stands one hidden probe in the page for one layout and takes it away. On a desktop it costs two media
queries, once, and the window's resize moved the section in CSS with no read. The script is 1.6 KB alone and 3.7 KB with the
2.1 KB it shares with other pieces, minified and gzipped. The styles are 0.9 KB.

## Not known

- A real phone: the iOS builds where svh moves while the bar slides, Brave's own model and a real keyboard are argued from tetraxp's
  code and notes, not measured here.
- At load the lock takes the small viewport, as CSS does. tetraxp's lock takes the larger of that and `innerHeight`, so a page
  opened with the bar already gone is a little taller there.
- A tablet that gains or loses a trackpad keeps what it was at load.
- The 120px limit is argued from two modeled bars. A real bar that moves the window by more would be read as a resize: in a browser
  that holds svh while the bar slides the read finds the same number, and in one where svh moves it would follow the bar.
- A split screen dragged while a field has the keyboard is taken for a keyboard until the field lets go.
