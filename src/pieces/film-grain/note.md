# Film grain

A faint grain over the page, redrawn 12 times a second, so a dark ground reads as black film stock and not as a screen that is
switched off. Light specks lift the dark, dark specks sink the light. Nothing else on the page changes color, size or place. A
page turns it on by putting one element in it.

It replaces the old `.xpui-grain` layer. That one was a gray noise tile at 5%, slid by a share of the screen, so some frames were
soft and the black turned gray. This one is drawn as two kinds of speck, every frame lands on whole device pixels, and it stops when
nobody can see it.

```html
<div class="xpui-film-grain" data-xpui="film-grain" aria-hidden="true"><span class="xpui-film-grain__layer"></span></div>
```

The whole page: the last element in `body`. One box: `data-xpui-covers="box"`, last inside a box that has a `position`. In a box it
follows the box's corners and lies under anything in that box with a `z-index` of its own.

| Parameter | What it does |
| --- | --- |
| Covers: `page` (default), `box` or `stage` | Fixed over the screen at `z-index: 90`, absolute in its box, or the split stage of the library's own card (below) |
| Strength: 0.02 to 0.08, step 0.01 | The layer's opacity. At its default the look's own `grain-opacity` stands (0.05 in the library's look). Never above 0.08, also if a look or a page says more |

Rate, tile and pattern are the piece's own. One grain per page or per box: a piece never has a grain of its own.

## What you see

Fine clumps about 1.3px wide, every pixel touched a little and the strong ones most. On a dark ground they are light specks. On a
light ground they are dark specks at 0.6 of the strength, so the same tile is quieter there. On an empty 480 by 140 area at
1440px, strength 0.05, against no grain at all:

| | Dark ground | Light ground |
| --- | --- | --- |
| The old layer | gray +3.7, grain 1.2 | gray -1.7, grain 0.6 |
| Film grain | gray +1.2, grain 3.1 | gray -1.2, grain 1.8 |

Over everything on the page, text and panels too. It never takes a pointer. A `<dialog>` in the top layer stands over it, so an open
dialog is clean. It has no blend mode, no blur, no glow, no vignette, no scratches and no fade.

## What moves, and when

12 jumps a second, a loop one second long: the whole layer jumps to one of 12 places inside one tile, each at least a quarter tile
from the one before, so no frame looks like a slide. Every jump is a whole number of device pixels, also at 125% or on a 3x phone.
The compositor moves it (one Web Animation of `transform`, step easing), so no script runs per frame. A pause waits for the
animation's first frame, because WebKit counts a pause that came before it into the time of the next resume. The tile is drawn once
per pixel ratio, in idle time, a few rows at a time, and again when the pixel ratio changes. It shows once the tile is ready: about
0.4 to 1.1 seconds after load on a processor 4 times slower, and a page that never wants grain never draws it.

| State | What happens |
| --- | --- |
| On and seen | Moves, 12 frames a second. `state()` says `moving` |
| Tab hidden (`document.visibilityState`) | Paused, still drawn where it was. `paused` |
| Its box off screen | Paused. `paused` |
| Less movement: the system setting, `still` on the html element, `data-xpui-motion="reduced"` around it | **Still grain**: the tile is drawn and shown, no animation, nothing moves. Switched live, both ways. `still` |
| A look with `grain-motion: none` (the studio's) | The same still grain. Any other value of that token lets it move |
| The speed guard says `light`, `lean` or `still` (below) | Fewer jumps a second, or the first frame held. `moving` or `still` |
| Save-Data (`navigator.connection.saveData`, or `prefers-reduced-data`) | **Off**, and the tile is never drawn. `off` |
| Forced colors, and print | Off, in the stylesheet too |
| No script | Off: the stylesheet shows nothing until the script has drawn the tile |

`mount(root)` gives `{ state(), pull(share?) }`. A grain takes no key, no focus and no touch, and says nothing. A page that switches its
look (`data-xpui-look`, on the html element or anywhere in the page) is watched: the studio's `grain-motion: none` holds the grain
still at once, and any other look lets it move again.

**The tile's size.** It is drawn at the page's pixel ratio, but never above 3: a ratio of 3 is a 768px tile, 2.4 MB, and a browser
zoom of 500% would otherwise draw a 2560px one, 26 MB, in one go. Above 3 the same tile is stretched, a little softer, and its jumps
are rounded to whole device pixels. A tile that is drawn is held by the grains that show it and its address is revoked when the last
lets go, also when the page is zoomed to another ratio and on `destroy()`, so a page holds one tile, never one for every zoom it has
been through. A browser that cannot make the tile is asked once more, and after that again at the next event that makes the grain look
again.

## The speed guard

The grain asks the page's speed guard (`behaviours/speed.ts`) what it may run, and keeps a run open while it is to move. The look is the
same at every level: the same tile, the same specks, the same first place. Only how often it jumps changes.

| Level | Jumps a second | The loop's frames |
| --- | --- | --- |
| `full` | 12 (film on twos), exactly as it was before the guard | 12, each held a twelfth of a second |
| `light` | 8 | 8 places, the same first one, each a quarter tile from the one before, the last also from the first |
| `lean` | 6 (film on fours) | 6 places, chosen the same way |
| `still` | the first frame held, no animation runs; `state()` says `still` | 1 |

**A change never makes the grain jump.** Every loop begins and ends in the first place, at every level. When the guard says another
level, the animation that runs is told to end with the loop it is in (`updateTiming({ iterations, fill: "forwards" })`: the compositor
ends it, no timer), and when it has, the next one is made from the same place, or the first frame is held as the layer's own transform.
Nothing is cut short and nothing is made in the middle of a loop: at most one second goes by. A level that is asked for again before
the loop ends keeps the loop going. Less movement and Save-Data are the visitor's, so they land at once, as before.

While it moves the grain keeps its run open, also at `still`, so that the guard can bring it back. It opens none when it is paused,
still for less movement or a look, off, or not yet drawn. The grain runs on the compositor, so a slowed processor cannot show its
cost: only late frames of the page can, and a grain alone stays `full`.

## The start page card

`covers: "stage"` (the preset "Start page card") is the library's own card: a stage 188px high, cut down the middle with the family's
open cut (3px gap, 2px corners at the cut, the outside corner elsewhere). On one side the plain ground, on the other the same ground
with the grain. The root is the stage, so it never lies over the page it stands on, and nothing in it has words. A real pointer (mouse
or pen) pulls the cut after it on the spring that follows a finger, kept between 15% and 85% of the width, and when it leaves the cut
goes back to the middle. A finger and the keyboard get the card at rest. Only the share of the two halves changes, never the height:
188px in every frame, and 259px for the card in the sheet. Less movement: the cut lands at once and the grain on its side is still,
not off. Save-Data: two plain halves. On the library's own site the grain shows only here and on its own page, never on the site's
ground. `demo.ts` is all "none": the card is not played, it is pulled, and `pull(share)` is what the tests and the site's pictures use.

## Cost

Measured in Chromium with the processor 4 times slower for the page (CDP `Emulation.setCPUThrottlingRate` 4), nothing else on the
page, 4 second windows, the operating system's own thread times with no tracing, 3 runs, extra over the same page with no grain.
The jumps were made two ways, and the old layer is measured the same way beside them. The animation, which the compositor runs by
itself, is the piece. The timer (one style change per jump) was built and measured, and not kept.

| Per jump, 1440 x 900 | Main thread (at 4x) | Compositor thread | Raster | Compositing in headless (software) |
| --- | --- | --- | --- | --- |
| One Web Animation, 12 a second (this piece) | 0.11 ms | 1.08 ms | 0.11 ms | 5.2 ms |
| Timer, 12 a second | 2.00 ms | 0.94 ms | 0.07 ms | 4.5 ms |
| The old layer, 25 a second | 0.05 ms | 0.58 ms | 0.15 ms | 5.8 ms |
| **2480 x 1400:** One Web Animation | 0.06 ms | 1.15 ms | 0.21 ms | 10.9 ms |
| Timer | 2.06 ms | 1.08 ms | 0.13 ms | 12.3 ms |
| The old layer | 0.06 ms | 0.71 ms | 0.32 ms | 14.2 ms |

| Per second, 1440 x 900 | Main (at 4x) | Compositor | Raster | The three together, per screen frame at 60 Hz |
| --- | --- | --- | --- | --- |
| One Web Animation (this piece) | 1.3 ms | 12.9 ms | 1.3 ms | 0.26 ms (0.28 at 2480; an earlier run 0.22) |
| Timer | 24.0 ms | 11.3 ms | 0.8 ms | 0.60 ms (0.65 at 2480) |
| The old layer | 1.2 ms | 14.5 ms | 3.8 ms | 0.33 ms (0.46 at 2480) |

**Why the animation was kept:** the renderer's three threads cost 0.26 ms per 60 Hz screen frame with the animation, against 0.60
for the timer and 0.33 for the old layer. The timer did not make the compositor cheaper: it woke 100 times in 4 seconds instead of
244, and still cost about as much per jump, so the cost is in drawing each jump, not in waking. What it added was a style change and
a commit on the main thread for every jump: 2.0 ms at 4x. There is no style recalculation and no layout with the animation.

**What this does not show.** Under 1 ms a frame is not shown. On each of the 12 jump frames the compositor costs about 1 ms (1.08
at 1440, 1.15 at 2480), the main thread 0.1 ms at 4x, and headless compositing in software adds 5.2 to 10.9 ms. The screen draws 49
frames in 4 seconds with the grain moving, and none while it is scrolled off, still, or off for Save-Data. The page keeps 60 frames a
second with 0 frames over 25 ms and no long task in Chromium at 4x (1440 and 390 wide, both grounds) and about 62 in WebKit. A real
graphics card, a real phone and a real Brave are not measured. A hidden tab is simulated (headless never reports one): the real
`visibilitychange` event with a stubbed state.

Drawing the tile at 4x, longest slice: 6 to 14 ms in most runs, 22 and 38 ms in two of ten, so never a long task.

## Text contrast

1440 pictures at 100% with grain off and on (five different grain frames), both grounds, in Chromium and WebKit.
The worst case is the 2nd percentile letter pixel against the 98th percentile ground pixel. Lowest over 18 samples: **5.27**
at strength 0.05 (14px second text on the light ground), 4.79 when 0.9 is asked for, because the piece and the stylesheet both stop
at 0.08. Median ratios move by 0.15 at most.

## Size

The script is 4.3 KB alone and 7.8 KB with the 3.5 KB that it shares with other pieces (the springs and the pointer are in it for the card, the speed guard is 1.7 KB of it), minified and gzipped. The styles are 0.6 KB.
