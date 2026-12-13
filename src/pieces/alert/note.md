# Alert

Something the page has to say, in its own place. The mark holds the colour. Where work is counted it is a strip: what is ready
stands lit, the last one is open and has the number, what is missing waits as thin slits. At work the mark grows to the edges,
and the whole alert is its strip: the words stand on the open block and walk with it. When it comes, when the work is done and
when it goes, its colour takes the whole surface. Nothing fades: one hard edge cuts from the old words to the new ones, through sign
and button too.

Four kinds: `trouble`, `warning`, `notice` and `done`, each with its own sign, so colour alone never says it.

## Calls

`mount(root)`, or `XPUI.alert.mount(root)` with the classic script. `words` is `{ title, text, ready }`, and what is left out
stays as it is. Title and text are plain words, no other piece inside them:

| Call | What it does |
| --- | --- |
| `start(words)` | The work has begun. Gives you the run |
| `run.step(words)` | It has got further: `{ ready: 10 }` |
| `run.done(words)` | It worked, and it stays. With `closesMs` it closes by itself after that time |
| `run.fail(words)` | It did not. The sign and the button are back |
| `show(words)` | Opens its room in the page, for one that has `hidden` in its markup. One that is done goes back to its button, in the same size |
| `close()` | Gives the room back, and has `hidden` again |
| `reset()` | As it was mounted |

A run has no say once something else has begun: another `start`, `show`, `close` or `reset`. `run.signal` is aborted then, so
give it to your own work. The root sends `xpui-alert-act` when its button is pressed, and `xpui-alert-close` when it has gone.

## Its room

Mark, words and button stand on one line, 12px from every edge at the normal spacing, and beside more than three lines mark and
button stand at the top. Their corner is the panel's, less those 12px. 68px high; in a narrow place the button goes under the
words and it is 124px. Higher where its words need more lines, also those it will say at work: see below.

It has one size from the first press to the end. `says` in `alertMarkup`, `[{ title, text }]`, is what it will say later: it has
room for the longest of them from the start, beside the mark and on the narrower block of the strip. Words that are longer than all of them make it grow once, softly. Under the words
the button keeps its place and says how it is going: `acting`, "Working", then `acted`, "Done". Beside them the strip lies over it.
It keeps that size however often it is started, and takes a new one only where the window does.

When it comes or goes, what is below follows softly, also over the `gap` of a column; the `gap` of a grid closes at once, and so does a
margin the page sets with a stronger rule than `.xpui-alert`, such as `.box .notice`. Keep
the words of a running work short: the block is between 196 and 300px wide.

Everything it does can be called while something else still moves: a new `start`, `show` or `close` goes on from where the
alert is at that moment. The corner is drawn by the surface alone and never changes: strip and colour end inside the hairline,
and the hairline takes the colour as it comes near.

## For everyone

- A `section` named by its title, which is a heading: `level` in `alertMarkup`, 3 unless you change it.
- Read once when it comes, at once if it is `trouble` or `warning`, else politely, and once at the end. The steps are never read.
- While it works the button can't be pressed. On its way out the alert is `inert`. If the focus was on it, it waits on the alert, and goes back to the button after `fail`.
  When the alert closes, it goes to where it came from, or else to what stands next to it.
- It doesn't close while a mouse moves over it or the keyboard is on it. Escape closes it once the work is done.
- Less movement: everything is there at once, and the share still shows. Forced colours: lit and waiting blades stay apart.
- Without JavaScript it stands there and can be read.
- What it says lies there two or three times, for the eye: on the strip and on the colour. Only the words themselves can be read
  out or reached. The copies are `aria-hidden`, but the page's search finds the words in them too.

**Size:** the script, with the button's and the rolling number's inside, is 6.9 KB alone and 12.0 KB with the 5.1 KB that it
shares with other pieces, minified and gzipped. The styles are 3.8 KB, the button's 2.7 KB and the rolling number's 0.7 KB.

## Inside another piece

`alertMarkup({ title, text, act, acting, acted, says, tone, ready, of, place, closesMs, hidden, level, className })` from `markup.ts` writes one, and
`mountAlerts(root, signal)` from `inside.ts` mounts them. It follows corners, spacing, accent and speed.
