# Release notes

A list of releases, newest first, each one a board with a clapper stick along its top: hard diagonal stripes. The newest board
stands open, and its stick runs the whole top in the accent, the one piece of color. The older boards are shut, one line each
(number, how many changes, the date), and their stick is a stub of three gray stripes at the start. Press a shut board and its stick
runs out of the stub to the far end, while the board's lower edge moves down and uncovers notes that are already in place. The boards
below give way and the boards above never move. Each board opens and shuts on its own, so several can be open; an older board's
stick is second ink, never the accent.

It is a version of the timeline idea (a list in date order with `<time>` on every entry), written fresh: no timeline is on main.

```html
<ol class="xpui-release-notes" data-xpui="release-notes" aria-label="Release notes">
  <li class="xpui-release-notes__board" data-xpui-latest>
    <details class="xpui-release-notes__slate" open>
      <summary class="xpui-release-notes__head" aria-label="Version 2.4.0, latest, December 8, 2026, 3 changes">
        <span class="xpui-release-notes__stick" aria-hidden="true"></span>
        <span class="xpui-release-notes__number">2.4.0</span>
        <span class="xpui-release-notes__tag">Latest</span>
        <time class="xpui-release-notes__date" datetime="2026-12-08">12/08/2026</time>
      </summary>
      <div class="xpui-release-notes__notes">
        <ul class="xpui-release-notes__list">
          <li class="xpui-release-notes__change"><span class="xpui-release-notes__kind">Added</span> <span class="xpui-release-notes__words">Two proofs side by side.</span></li>
        </ul>
      </div>
    </details>
  </li>
  <!-- older releases: the same, without data-xpui-latest and open, with "2 changes" in the tag -->
</ol>
```

`releaseBoards(releases)` in `markup.ts` writes the boards from a list of `{ version, date, changes: [{ kind, words }] }`, newest
first. The date is an ISO date (`2026-12-08`); it is shown as 12/08/2026 and said as December 8, 2026, and anything that is not a
real date throws. The kind is written in sentence case ("Added", "Changed", "Fixed") and the styles set the capitals.

| Parameter | What it does |
| --- | --- |
| Releases: 1 to 4 (default 4) | How many of the sample releases it shows. The library's card shows 3 (`short`) |

**Without JavaScript** every board is the browser's own `details`: each opens and shuts with a press, Enter or Space, every
release's notes are in the page, and find in page opens a shut board in Chrome. The stub and the full stick come from `open`, so the
look is the same; only the movement is missing.

**With JavaScript** the module draws the opening and the shutting and nothing else. A press opens `open` at once, so the notes are
laid out where they will stand, then one number from 0 to 1 (`--xpui-release-notes-share`) draws both the stick's front and the
height of the notes, on the `sheet` spring. Shutting sets `open` back only when the edge has come home. Pressed again halfway, it
turns back from where it is. While a board moves it has `data-xpui-moving`; at rest nothing of the module's is on it. If the page,
a link or find in page opens or shuts a board, that stands at once. A held key opens and shuts nothing more. It sends no events:
the browser's own `toggle` says when a board has opened or shut. Mounting it changes nothing and asks for no frame; `destroy()`
lands a board that is moving where it was going and leaves the markup as it was.

**Less motion:** a press lands in the same frame, the end state at once.

**The stick** is a mask of whole stripes (`mask-repeat: space`), so it begins and ends on a whole stripe at every width, and its
ends stay clear of the board's rounded corner: the start is the corner less 8px (a stripe leans 8px), the end the corner, and never
less than the inside spacing. Open, the front lies along the last stripe's own far edge, so nothing past it can show. Right to left the stripes lean the other way and the stub is at the right.

**Widths:** from 256px. Under 300px of its own width the date goes under the number. From 640px the number, the count and the date
keep one line in a first field 340px wide, open or shut, and the notes stand beside them, never wider than 60ch. All by container
queries on the list itself, never the screen.

**Long versions:** the tag ("Latest", "2 changes") and the date never shrink or break, and nothing is clipped or drawn over
anything else. A version of up to about 10 characters ("2.0.0-rc.1") keeps the one line at every width; a longer one
("15.1.0-canary.12") wraps inside its own column, to two lines, or three at 22 characters.

**Follows** corners (the outside corners of the first and last board, and where the stick ends), spacing, speed and accent. In
forced colors the stick is GrayText shut, CanvasText open, Highlight on the newest.

Size, minified and gzipped: the script alone 0.8 KB, 4.0 KB with the 3.2 KB it shares with other pieces (the springs and the mount); the styles 1.6 KB.
