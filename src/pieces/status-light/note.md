# Status light

Two halves of one disc, and a word that says the same. They meet for online, part for busy, slip out of step for away and turn
their backs for offline, so nobody needs the colour. From one to the next they move from where they are, also when they are called
somewhere else on the way. Both sizes have a soft glow in their own colour.

| `data-xpui-state` | Its word | The halves |
| --- | --- | --- |
| none, or `online` | Online | Meet |
| `busy` | Busy | Lie one above the other, with a gap |
| `away` | Away | Out of step |
| `offline` | Offline | Back to back, grey and without light |

```js
// in a <script type="module">, so that it runs after the light's own script
const light = XPUI.statusLight.mount(document.querySelector(".xpui-status-light")); // the same one, if it is mounted already

light.set("busy");
```

Setting `data-xpui-state` on the root does the same. `statusInside({ state, words, of })` in `markup.ts` writes the inside with words
of your own. All four are in it, so nothing beside it moves when it changes.

**A screen reader hears a change once,** politely: the word, from a hidden line of the piece's own. Where a page has several, give
each a name with `of: "Chat"`, and it says "Chat: Busy". In a list that changes all the time, take `role="status"` off that line, or it
never stops talking. "Show the word" switched off leaves the hidden line.

**Two sizes:** 12px beside a name (8 to 16 with `--xpui-status-light-size`), and with `data-xpui-size="large"` one of 144px with 40px of room around it for the glow. The glow
is drawn with WebGL, by one hidden canvas for all the lights of a page. Where the browser has none, the large one is flat.

The small one is a drawing of its own: always one whole disc, nearly black where the halves leave it open (nearly white on a light
ground), with a fine rim in its own colour all the way round, so the ground never shows through. The gaps are counted in whole pixels
of the screen, so they are sharp at every size and zoom. Where a gap would not lie in the middle, the disc is one such pixel wider.

**In another piece,** such as an avatar: `statusDrawing({ state, className })` from `markup.ts` is the light alone, and
`mountStatusLights(root, signal)` from `inside.ts` runs it. Name it in `uses: ["status-light"]`. It says nothing there, so that piece
puts the state in words. `--xpui-status-light-size` gives a small one another size, and on a picture `--xpui-status-light-ring: var(--xpui-ground)`
a ring in that colour.

- **At rest no script runs.** The glow of a large light that is online rises and falls by a seventh, once in 7 seconds: it is painted
  twice, and the browser fades one over the other. It stops out of sight, in a tab in the background and with reduced motion. Switch it off with `data-xpui-breathes="false"` on the root, or with
  `mount(root, { breathes: false })`. Small ones stand still, and so do the other three states.
- **Out of sight** a change is there at once, and nothing runs.
- **Reduced motion:** the new state is there at once, and the glow stands still.
- **Forced colours:** the shapes in the system's ink, without the glow.
- **Without JavaScript** it shows the state it was sent with, flat.
- Follows spacing (the room around the large one) and speed. It has no corners, and its colours mean something, so it
  leaves the accent alone.
- The house style has no glow on a thing at rest. The large light is the exception: its light says that someone is there.

**Size:** the script is 5.3 KB alone and 8.3 KB with the 3 KB that it shares with other pieces, minified and gzipped. The styles are 1.2 KB.
