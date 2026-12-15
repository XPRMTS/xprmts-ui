# Ambient light

## The API

| | |
| --- | --- |
| Root | `class="xpui-ambient-light" data-xpui="ambient-light" data-xpui-pair`, on any element the page chooses (a section, a card). The script adds `data-xpui-pair` if it is missing. |
| The work | The first `img[data-xpui-ambient-source]` inside the root, or else the first `img` inside it. `loading="lazy"` works (checked in both engines); `srcset` should (not run in a browser). It is read when it has loaded and the root is on screen. A later `src` (or a `srcset` pick) that loads is read again: one change. The picture is the one in the root at mount; a new `img` element is not followed. |
| A given color | `data-xpui-ambient="#7a5c3e"` on the root (any CSS color: hex and `rgb()` are read directly, anything else through one canvas pixel). Shown at once at mount, with no change and no reading of the picture. Changed later: one change. Taken away: back to the picture, or the house ink. |
| `data-xpui-paints` | `box` (default): the piece lights its own box, behind everything in it. `none`: it paints nothing and only sets the two properties. `card`: the library's start page card. |
| `--xpui-ambient` | Set on the root, inherited by everything inside. The work's color as text: at least 4.5 to 1 on the ground, also where the piece's light is strongest, on both grounds of the look. Where no shade of the work's color reaches that without turning gray, the house ink (`--xpui-bone`). Never the accent. A registered `<color>`, so it changes smoothly. |
| `--xpui-ambient-soft` | `--xpui-ambient` mixed 45% into `--xpui-ground`: a quiet edge or a quiet fill. Not for text. |
| Without script | The stylesheet alone: `--xpui-ambient` is the house ink and nothing glows. A given color is not shown without the script (it has to be clamped first). |
| Forced colors, print | No light, and `--xpui-ambient` is `CanvasText`. The script reads nothing (`state()` is `off`). |
| `mount(root)` gives | `state()`: `ink`, `lit` or `off`. `colors()`: `{ work, text: { light, dark }, light: { light, dark } }` as hex, or `undefined` while the ink stands. `relight()`: read the picture again. `swap()`: on the card only, the other work. |

```html
<section class="xpui-ambient-light" data-xpui="ambient-light" data-xpui-paints="none" data-xpui-pair>
  <figure style="border: 1px solid var(--xpui-ambient-soft)">
    <img data-xpui-ambient-source src="work.jpg" alt="..." width="1200" height="1500">
    <figcaption style="color: var(--xpui-ambient)">The work's name, all of it in the work's color</figcaption>
  </figure>
</section>
```

The color is for a whole line (a name, a caption, a date) or an edge. Never one lit word inside a headline: the house turned that
look down (DECISIONS, 2026-12-12).

## What it is

A soft light behind a work, in the work's own color, as on tetraxp: the room takes the color of the picture that is in it. The
color comes from the work (its pixels, or a color the page gives) and is clamped twice: once as light, so it is never a raw
saturated glow, and once as text, so words in it read on the page's ground. It changes once, slowly, when the work changes, and
does nothing at all at rest.

## The color

**Picked.** The picture is drawn at 32 by 32 on a canvas. Pixels under half opacity are not the work. Each pixel counts by its
chroma (in OKLCH), less near black and white, in twelve hue families of 30 degrees; the heaviest family's weighted mean is the
work's color. So a rust collage on a dark sheet gives rust, not the brown average, and a work with two colors gives the one there
is more of. A work with almost no color (mean weighted chroma under 0.015) gives its plain average, which is gray.

**As light.** On a dark ground: the work's color with OKLCH lightness from 0.66 to 0.68 and chroma 0.15. On a light ground: a
pale tint, lightness at least 0.78, chroma 0.15, at full strength. The chroma is a floor as well as a cap, so a quiet color (moss,
olive) shows as a pool of its own color, as a red does. A work with chroma under 0.06 gets that share of the floor, so a gray work's
light stays gray. Chroma gives way where sRGB cannot show it; lightness and hue never do.

**As text.** The nearest lightness of the same hue that reaches 4.5 to 1 against the ground and against the ground under the
strongest light the piece paints (the card's two pools where they overlap, 45%), so one pair of colors holds in every mode. A color
that already reads is left as it is. If the clamped color has chroma under 0.02, the house ink stands. Both grounds come from the
look's own `--xpui-ground` (read as `light-dark()`), so another look with other grounds is clamped against its own, and a page that
switches its look (`data-xpui-look`) is clamped again at once.

## What moves, and when

| | |
| --- | --- |
| The work's color arrives or changes, the root on screen | One change over `--xpui-time-ambient` (1800 ms) on `--xpui-ease-cine`: the text color moves as a registered property, and two lights cross by opacity only (the compositor does that). The transitions exist only while `data-xpui-relight` is on the root; the script takes it away when they have finished. |
| At rest | No transition, no animation, no frame, no timer. A switch of the page's ground lands at once, with the rest of the page. |
| Less movement (system setting, `still` on the html element, `data-xpui-motion="reduced"` around it) | The new color lands at once. Asked for in the middle of a change: it lands there. |
| Off screen | Nothing is read until the root is on screen (IntersectionObserver). A change that happens off screen (a given color, a look) lands at once. |
| Hidden tab | A change lands at once. |
| A picture from another site | Not read: the house ink, with no error in the console (WebKit writes one for a refused canvas even when the page catches it, so the piece does not try). A picture with `crossorigin` is read. A picture that fails to load: the house ink. |
| The same colors again (read again, the same work from `srcset`, the same color given twice) | Nothing changes, and a change that is running goes on. |
| A picture that went to another site on the way (a redirect) | The canvas it tainted is let go, so the next picture and any given color get a clean one. |
| A change in the middle of a change | The fainter of the two lights takes the new color, which is the smallest step anyone could see. Measured only in the tests, not by eye. |

## The start page card

`data-xpui-paints="card"` (the preset "Start page card"): a stage 188px high on the plain ground, a stand-in collage 96px wide in
the middle with its light behind it and a little from the floor (34% and 16%, a little stronger than in a box, 22% and 12%, so it
is seen at a glance on a small stage), and its name under it in `--xpui-ambient`. At rest it is one still picture. A pointer (mouse
or pen) coming onto it brings the other work once (rust, then moss), and the light follows over 1800 ms; each time it comes, one
change. A finger and the keyboard get it at rest. It never changes by itself and nothing loops. The stand-ins are drawn shapes, not
the founder's work.

## Measured

Chromium and WebKit (Playwright), 1440 and 390 wide, both grounds, through qa-kit. Scripts in
`~/.cache/qa-kit/ui-kit/build-ambient/`.

| | Chromium | WebKit |
| --- | --- | --- |
| Transition length (from the running transitions) | 1800 ms, three of them | 1800 ms, three of them |
| Biggest step of the text color in one frame, as a share of the whole change | 3.9% dark, 4.6% light | 3.9%, 4.6% |
| Biggest step of a light's opacity in one frame | 0.039 | 0.041 to 0.044 |
| Frames that went backwards | 0 | 0 |
| During a change: frames over 25 ms, long tasks | 0, 0 | 0, 0 |
| At rest for 2 s: requestAnimationFrame, timers, animations | 0, 0, 0 | 0, 0, 0 |
| Card height in every frame of a change | 188 px | 188 px |
| `html.still`: the new color | in one frame, no animation | same |
| Text on top, against the worst pixel behind it (rust, card and box) | 5.45 to 6.40 | 5.45 to 6.36 |
| Another site's picture | ink, no console error | ink, no console error |

The 8-bit gradient steps by one level every 8 px or so on the dark card at 2x; no banding was visible at normal brightness.

## Size

The piece's own code is about 4.4 KB minified and gzipped (color math 1.9, the mount 2.1, the card 0.4). The classic script with
the shared runtime is 5.9 KB, the module 8.0 KB. The styles are 0.8 KB.

## Not tested

A real phone, a screen reader, Firefox, Safari on a Mac, Brave on Windows. A picture that redirects to another site (WebKit may
write a console error there). A `<picture>` or `srcset` switching sources on resize (the code reads the new `currentSrc` on its load event; no browser run covered it). Very large pictures (the draw onto
the 32 px canvas is not timed). Forced colors in a real browser (only in the tests). A real hidden tab. The change in the middle of a
change, by eye.
