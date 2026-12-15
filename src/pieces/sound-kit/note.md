# Sound kit

Three tiny interface sounds a page can allow: **open**, **close** and **tick**. Each is one struck glass, rebuilt from the tink in
tetraxp's menus (`tetraxp/src/lib/uiTink.ts`): the same FM bell with a breath of air, never two notes, but shorter (under 150 ms
against its 320) and without its room. They are quiet on purpose, felt more than heard. The founder approved tetraxp's tink on
Oct 9 2026 ("tiny crystalline single tinks"); an agent measured it at about -38 dBFS. Our cap of -36 dBFS is PROPOSED.

| | Note | How it is struck | Length | Peak |
| --- | --- | --- | --- | --- |
| Open | G6, 1568 Hz | 2 ms, bright, with a sparkle an octave and a fifth up | 140 ms | -36 dBFS |
| Close | D6, a fourth lower | 6 ms, darker, softer, no sparkle | 120 ms | -39 dBFS |
| Tick | G7, the sparkle alone | 1 ms | 40 ms | -42 dBFS |

Close answers open: lower, darker, softer and shorter, set down instead of struck. It is not a copy, and the two are never played as
a pair of notes.

The card shows open and close as two plates with the cut between them. Each plate is the sound's shape, drawn from the same
numbers that make it, with its name and its length. Press one to hear it: what has been heard lights up in the accent from left
to right in the sound's own time, and then the light goes out.

## What the page gives it

- **Off until the visitor turns sound on.** Two things have to be true for the page's sounds to play:
  - the page allows them: `<html data-xpui-sound>` (any value or none). Without it nothing plays, whatever the visitor chose.
  - the visitor turned sound on. A visitor who never chose hears nothing.
- **The visitor's choice** is kept in this browser under `xpui.sound` (`on` or `off`). Where the browser keeps nothing (a private
  window that blocks storage), it holds for the page.
- **A sound switch of the page's own.** The kit has no switch yet. A page offers one with a button of its own that calls
  `sounds.choose("on")` or `sounds.choose("off")`, and shows `sounds.choice`. Every copy hears `xpui-sound` on the document with
  `detail.choice` and `detail.on`, so two such buttons stay in step.
- **Reduced motion does not turn sound off.** Less motion and less sound are different needs, so each has its own switch.

```js
// in a <script type="module">, after the kit's own script. <html data-xpui-sound> allows its sounds
const sounds = XPUI.soundKit.mount(document.querySelector(".xpui-sound-kit"));
sounds.play("open"); // in a press of the visitor's, once they turned sound on; otherwise nothing plays
```

The module also exports `playSound(document, "open")`, `chooseSound`, `soundChoice` and `soundOn` for a page that imports it.

## What it does

- **Nothing before a press.** No AudioContext exists until the first sound is asked for during or just after a press. Where the
  browser says so (`navigator.userActivation.isActive`), the kit asks. That stays true for a short while after a press (about 5 s
  in Chrome), so a sound asked for in that window still plays; before the first press nothing does. Elsewhere the context is made
  inside the call and only starts inside a press anyway. So the browser never warns about autoplay.
- **The card's press is the ask.** A plate plays its sound even where the page has not allowed sound and even for a visitor who
  has not turned it on, or turned it off: the visitor pressed something that does nothing else. The page's own sounds (`play`)
  keep both rules.
- **One of each at a time.** The same sound again stops the one still ringing with a 4 ms fade and starts over 4 ms later, so a
  fast repeat never stacks. Different sounds may ring together.
- **One context for the page,** shared on the document, because each piece that uses the kit brings its own copy of the code.
- **Nothing at rest.** No timers. When the last sound has ended, the context is suspended, and the next press wakes it. Every
  play asks for a resume, which comes after any suspend still on its way, so a press right after a sound ended is not lost.
- **Safari.** An older Safari's `webkitAudioContext` is used where it is the only one. The context is resumed inside the press,
  also from `interrupted` (an iPhone after a call). The ringer switch silences it on an iPhone, which is right for interface sounds.
- **Never the only sign of anything,** and nothing is said to a screen reader: the sounds have no words.

## How the sounds are made

Plain arithmetic into one buffer per sound, once per sample rate, then played by Web Audio. No files: 0 bytes of audio. The air
is the same every time, so each sound is the same every time. Each is normalized to its peak and ends on a silent sample.

Measured offline in Chromium and WebKit through the kit's own play path, into an OfflineAudioContext at 48 kHz: open -36.00 dBFS
and 140 ms, close -39.00 dBFS and 120 ms, tick -42.00 dBFS and 40 ms, none clipped.

## Keys and a screen reader

Each plate is a button. Its name is "Play the Open sound, 140 ms"; the drawing and the words on it are hidden from a screen reader,
so nothing is read twice. Enter and Space play it, as a click does. The focus ring shows only with the keyboard.

## Reduced motion, forced colors, no JavaScript

- **Less motion:** no sweep. The plate lights whole for 150 ms (the time across a plate), and the light goes out at once.
- **Forced colors:** each plate has an edge, and the light is the system's highlight.
- **No JavaScript, or no Web Audio:** the plates are disabled in the markup, so they are a picture of the two sounds and not buttons
  that do nothing. The module takes `disabled` away, and puts it back when it ends.

## Size

Gzipped, counted as `docs/pieces.md` says: the classic script is 4479 B with the shared part. The shared runtime part is 2571 B, so
the kit and its card are about 1.9 KB alone; of that the sound behavior (`src/behaviours/sound.ts`) is about 1.4 KB, which other
pieces will share. Styles 1047 B.

## Not tested

Real speakers or headphones (the test browsers are muted: every number here comes from rendering, not listening), a phone, Safari
on an iPhone with the ringer switch, Safari on a Mac, Firefox, a screen reader.
