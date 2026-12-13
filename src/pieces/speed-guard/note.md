# Speed guard

Heavy effects ask one question, "what may I run?", and hear when the answer changes. The guard starts from two coarse hints about the
device, then watches frames only while something heavy runs, and steps one level down when frames run long for a while. Every level
keeps the same look: fewer jumps a second, a smaller tile, a lighter blur. It never turns into a different design.

It comes in two parts.

1. **The guard** (`src/behaviours/speed.ts`): one per page, bundled into each piece that asks. No markup, no styles.
2. **The readout** (this piece): a list that says which level this browser runs here, as one second of film at each level. It asks
   the guard like any piece and runs nothing.

```html
<ol class="xpui-speed-guard" data-xpui="speed-guard" aria-label="Speed"> … four rows … </ol>
```

**Not tuned on real devices.** The thresholds are taken from the shop's frame governor and tetraxp's opening shot, and were tried
in Chromium with the processor slowed down 4 and 6 times, and in WebKit. They were not tried on a real phone, a real graphics card or
a real Brave. Try them there before a site relies on them.

## The levels

Four, named so they can stand in links and attributes.

| Level | What a piece does there | Film grain | The sketch's test load |
| --- | --- | --- | --- |
| `full` | As designed | 12 jumps a second | a 512px noise tile, every frame |
| `light` | Fewer pixels or a shorter repeat, nothing anyone notices | 8 jumps | a 384px tile, every frame |
| `lean` | Half the rate, and the light level's savings | 6 jumps | a 256px tile, every second frame |
| `still` | One frame, nothing moves: what less motion already shows | the held first frame | one tile, held |

Each piece writes its own row in its note. The rule for a row: same colors, same size of every speck and edge, same place. Only how
often, how many pixels and how far a blur reaches may change. A piece that cannot step without a different look skips a level.

## What a piece asks

```ts
import { watchSpeed } from "../../behaviours/speed.ts";

const speed = watchSpeed(root, signal);   // a third argument, the piece's own `motion`, saves a second watcher
speed.level                                // "full" | "light" | "lean" | "still": what this piece may run now
speed.why                                  // "start" | "frames" | "pinned" | "motion" | "data"
speed.onChange((level, why) => …)          // each time it changes, while mounted
const stop = speed.run();                  // heavy work runs from now on; stop() when it rests, pauses or is out of sight
```

`level` is the last answer, worked out again on each event that can change it, never once a frame. Nothing is timed without an open
`run()`. Keep the run open while the piece is to move, also at `still`: that is how the guard learns it may go back up.

**A change of level never makes anything on screen jump.** The guard says the level changed; the piece changes at its next natural
pause, such as the end of a loop, and never in the middle of a frame. The film grain is the example: it is told to end with the loop it
is in, every loop begins and ends in the same place at every level, and the next level goes on from there.

## How it decides

**At the start.** Two hints, each collapsed into one bit at once and then forgotten: a screen meant for fingers
(`(hover: none) and (pointer: coarse)`), and few cores or little memory (`hardwareConcurrency <= 4` or `deviceMemory <= 4`). Neither:
`full`. One: `light`. Both: `lean`. This is also the ceiling: frames never take it above where the device started. The shop learned
on phones that script frames look fine while the compositor pays.

**While something heavy runs.** One `requestAnimationFrame` loop for the whole page, in looks: 2 seconds when the first run opens, then
10 seconds of nothing, then 2 seconds again, for as long as a run is open. In each frame it notes the gap since the last frame and, from a
message posted in the frame, how long that frame's own work took.

**The screen's own interval.** Learned again in each look, so a screen that changes rate (Low Power Mode) is judged by the new one. From the first 12 frames of a look, if they are quiet (their work under 40 % of the gap), the guard
takes the screen's rate when it is one a screen has (30, 60, 90, 120 or 144 a second, within 10 %), and judges frames against it. A
30 a second screen is not slow. Frames are never judged by less than 60 a second, so a 120 Hz screen that draws at 60 is not slow
either. A device that is slow is not taken for a slow screen: its frames are busy, and busy frames teach nothing. A screen that is
slow while its processor idles (a weak graphics card) reads as a 30 a second screen, which is the limit of what frames can tell.

**Down, after sustained long frames.** A frame is late when it took more than 1.4 times the budget (16.7 ms, or the screen's own interval
when it is longer). When 10 of the last 30 frames are late, and at least 12 frames are in, the level goes down one step. Then it waits
1 second and looks again at the new level's frames, so it steps again only if the new level is still too slow. A gap of any length is one frame: a hidden tab ends the look before it
can make one, and a long task or a sleep is one late frame of 30. A screen under 15 a second never gives a look 30 frames, so a look
that got fewer is judged at its end: at least 3 of its frames late, and a third of them (two long tasks of a second each are not a slow device). One spike is one late frame of 30. Below about
1.5 frames a second a look has too few frames to say anything, and the level stays.

**Up, slowly.** One step up only after three good looks in a row and at least 20 seconds after the last change. The time is its own rule: a look also begins when a run opens or a tab comes back, without the rest between looks. A good look: 30 frames
in, at most 2 late, and the frames' own work under 40 % of the budget, so the level above has room. A level that has to be left within
20 seconds of stepping up to it is not tried again on this page: it can try once, and it cannot flap.

**What wins.** Save-Data or `prefers-reduced-data`: `still` (why `data`). Less motion (the system, `still` on html,
`data-xpui-motion="reduced"` around the piece): `still` (why `motion`). Then a pin. Then the frames. The visitor's ask beats the page's
pin, and both stop all timing for that piece.

## What the page gives it

| Where | What | Default |
| --- | --- | --- |
| `data-xpui-speed` on html or any element around a piece | `full`, `light`, `lean` or `still` pins that level for everything inside. `auto` or nothing lets the guard decide. The nearest one wins, also across shadow roots, as `data-xpui-motion` does | `auto` |
| The readout | `<ol class="xpui-speed-guard" data-xpui="speed-guard">` with its four rows. The script marks the level with `aria-current` | |

A pinned page times nothing for the pinned pieces. The readout has no parameters of its own beyond look, accent and display.

## What it never does

- **Reads only what the effect needs:** `matchMedia` for a coarse pointer, less motion and less data, `navigator.hardwareConcurrency`,
  `navigator.deviceMemory` and `navigator.connection.saveData`. No user agent, screen, pixel ratio, language, timezone, graphics card
  or canvas. Any page can read these itself, so the guard adds nothing a page did not have.
- **Stores nothing and sends nothing.** No storage, cookie, IndexedDB or cache: a reload starts from the hints again.
- **No permanent loop.** At rest there is no timer and no frame callback: none while no run is open, none while every run is pinned or
  held still by less motion or Save-Data, none in a hidden tab. A piece that the guard itself has taken down to `still` keeps its run
  open, and the guard looks 2 seconds in every 12: that is the only way back up.
- **No different design.** It changes how much is drawn, never what is drawn.
- **No words to the visitor.** It announces nothing and takes no focus. The readout names the level in its list, that is all.

## The readout

The start page's card: one second of film at each level, on the plain ground, 188px high. Four rows, Full, Light, Lean, Still, each
a strip of 12 frames. A solid frame is a new picture and a hairline frame holds the one before: 12, 8, 6 and 1 new pictures. The level
the guard allows here and now is the one field of colour: its name in full ink and its new frames in the accent. The others are the idle
blade, with their names in second text.

It is a true picture, and it is still: the strips are the rule, not a meter, and the marked row is this browser's real answer (a
desktop `full`, a phone `light`, less motion `still`). Nothing moves at rest. When the level really changes (the grain on the same page
stepping), the accent passes to the new row as a plain colour change, `time-tint`, both rows at once. It keeps 188px in every frame.

No touch, no keys: it is not a control. The list is named "Speed", the current row has `aria-current="true"`, the strips are
`aria-hidden`. Forced colors: frames in GrayText, the current ones in Highlight, hairlines kept.

## Cost

Per look frame: one `requestAnimationFrame` callback that stores two numbers, and one `postMessage`. Over a running page: 2 seconds of
every 12. At rest: nothing. The readout runs nothing; it changes one attribute on two rows when the level changes. Added to the film
grain, the guard is 1.7 KB gzipped (the grain's classic script went from 6.1 to 7.8 KB); the readout alone is 3.9 KB gzipped, most of it
what every piece shares.

## Not measured

WebKit's real hidden tab, Firefox, a real phone, a real graphics card, and Brave at 2480 wide. A real weak GPU shows only through late
frames, and a slowed processor cannot prove it: under it the grain alone stays `full`, which is the truth for its main thread.
