# Audio player

Seek on the waveform. A playing track continues from the new position. A paused track stays paused until you press Play.

Hold still to expand the area under your pointer. The scale marks whole seconds, or half seconds when less than three seconds are visible. Labels stay at least 12px high and drop out when they would overlap. The time appears above the waveform so your thumb leaves it visible. The accent fill shows elapsed time and resets when the track ends.

- Pointer: a press on a sound that plays goes on from that place, a press on one that does not moves the place and plays nothing.
  A hand that rests 120 ms opens the sound; past the opening's ends it closes and opens again where the hand rests next. Letting go
  takes the place under the hand, Escape while holding goes back to where it was.
- Finger: it waits 100 ms, or for a sideways move, or for the lift, so a thumb that scrolls the page over the sound changes nothing.
  A thumb that rests a moment and then goes up or down, more than 12 px, still scrolls the page, plays nothing, and a sound that plays goes on. Once the finger has gone sideways
  with the sound, the page stays where it is.
- Keyboard: the sound is a real slider (`input type="range"`) with the focus ring. Space plays and pauses, Left and Right (and Up and
  Down) go a twentieth of the sound, from 1 to 5 seconds (1 on the 20 second example), Shift with them a quarter of it, up to 10, and never less than a plain arrow (5 on the example),
  Page Up and Page Down 30, Home and End go to the start and the end, Escape stops it. A paused sound stays paused, a playing one goes on. A press on the shape shows no ring; the first key after it brings the ring to the slider.
  The slider's own step stays 1 second, so a screen reader moves it by one. The button is the next stop.
- Screen reader: a group named by the title, the slider "Place in Plain notes", read as "0:07 of 0:20"; while it plays, value and words move together, a second at a time. Moving it from a screen
  reader moves the sound from where it is, also while it plays and the value it last heard is a few seconds old. "Didn't load" is said once, politely.
- Nothing is loaded before the first press of the button (`preload="none"`), and a press on the shape loads nothing. A press while it loads waits for it; the button says Loading only after
  250 ms. A file that is refused says "Didn't load", the button says Try again, and the times keep the place that was chosen.
- Two players on a page: the one that starts stops the other, also between copies of the script.
- It never starts by itself. It stays silent from the press until the sound really goes, also while the first press loads the
  file, and then comes in softly over 160 ms. On iPhone and iPad a page can't set the volume, so there it starts at full level.
- Leaving the page stops it, also into the browser's back-forward cache.
- Less movement: it opens and closes at once, and the words of the button change at once.
- Without JavaScript it is the browser's own player with its controls.

The copied lines say `src="your-track.mp3"` with a comment to point it at your own file; the site's card plays our own sample.
`audioPlayerTag(root, { src, title, seconds, shape, comment })` from `markup.ts`. `seconds` and `shape` come from
`node src/pieces/audio-player/measure.ts song.mp3` (it needs ffmpeg, and never ships): the shape is a list of how far each stretch
swings up and down, from 0 to 99, 40 stretches a second and at most 1200, as `data-xpui-seconds` and `data-xpui-shape`. Without
them it shows a plain line, and `–:––` until the file has said how long it is. Nothing is measured in the page: no audio context, nothing
decoded while it plays. The server has to answer byte ranges, as every static host does; one that
doesn't can't be sent to a place, and a press there plays from the start.

The handle has `play(from?)`, `pause()` and `seek(to)`, in seconds. The page hears the audio element's own events (`play`, `pause`,
`timeupdate`, `ended`). States on the root: `data-xpui-state` is `play`, `load`, `pause` or `again`; `data-xpui-open` while the sound
is open, `data-xpui-held` while a hand has it. Height of the shape: `--xpui-audio-player-tall`, 136 px (88 to 240). Width: 256 px and up.

The example sound is ours, a struck bar of wood over two long low tones, made note by note in `notes.ts`; `samples.ts` holds that
file and what `measure.ts` says about it. Follows corners, spacing, speed and accent. A sound runs from left to right on every page,
so the shape and its times keep that order on a right-to-left page; the title and the button follow the page.

**Size:** the script is 4.8 KB alone and 8.7 KB with the 3.8 KB that it shares with other pieces, minified and gzipped. The styles are
1.6 KB. It is plain ASCII, so a page that names no charset reads its times right.
