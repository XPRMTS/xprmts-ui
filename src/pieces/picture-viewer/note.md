# Picture viewer

Press a picture and it gets up from its place on the page: the picture itself, not a copy. While it grows to as large as the window
allows, always whole, the page shuts behind it like two blades, from above and below, and they meet in the middle of its place. The
place stays where it was, a bare piece of the accent color, for as long as the picture is away. Going home, the page opens again
around exactly that place, wherever it is now: after a scroll, or a window that has changed its size meanwhile. The page behind it
does not scroll while it is open, and closing never moves it.

- Pointer: a press on the open picture goes closer at that point (`closer`, 2.5 times); the spot that was pressed stays under the
  pointer. A second press goes back. Ctrl and the wheel go closer step by step; the wheel moves a picture that is closer. A press on
  the ground beside it, "Put back" and Escape all take it home the same way.
- Finger: swipe sideways for the next and the one before. Pull it down and it follows the finger 1:1, smaller as it goes, while the
  page opens around its place; let go past 110 px, or thrown, and it goes home from where it is. Less goes back up. Two fingers go
  closer, up to 8 times.
- Keyboard: Enter opens it with the focus on the picture. Left and Right go on (mirrored right to left), Home and End to the first
  and last, Plus and Minus go closer and back, the arrows move a picture that is closer. Tab stays inside. Escape takes it home and
  gives the focus back to its place.
- Screen reader: the window is a dialog named "Pictures". The picture is a button named by its title and `alt`, pressed while it is
  closer. Going on is said once, politely: "Harbor at low tide, 2 of 3". The title and the count are text.
- Less movement: it is large at once, and home at once. The same edges.
- Without JavaScript the pictures stand whole on the page. A place made with `href` is a link to the picture's own file.
- Hidden by the page (`hidden` on it or around it) or taken out of it while a picture is open, it is home at once and the page
  is live again; the page hears that it closed. Moved in one go (taken out and put back in one task), it goes home on the next
  frame, press, key or wheel. While it can't be seen, a press or `open(i)` opens nothing, and a window the page opens itself
  (`showModal()`, `command="show-modal"`) closes again at once.

`placeMarkup(picture)` makes one place; it can stand anywhere inside the viewer, also in a text. `wallMarkup(columns)` sets places in
columns of one height, none of them cut or stretched. `viewerInside(places, all, words)` adds the window; `all` holds the pictures in
the order of the places. Each picture has `src`, `width` and `height` (only the shape counts), `title`, `alt`, and may have `href` and
`extra` for the img (`srcset`, `sizes`, `loading`). `words` sets `name`, `close`, `previous`, `next` and `count(at, all)`.

`open(i)` opens a picture or goes on to it (a number that is no picture does nothing), `close()` takes it home. `destroy()` while one
is open tells the page that it closed. The root tells `xpui-picture-viewer-show` with `{ open, at }` as it
opens, goes on and closes.

The window uses the page's ground and text tokens. The three example pictures are drawn by us in `piece.ts`: a wide one, a tall one
and a square one. Follows corners, spacing, speed and accent.

Its movements run on `moves.ts`, not on the shared `behaviours/springs.ts`, which holds a fixed set of values and starts each one
at the speed it already has. Here a value can be let go at the speed of the hand that held it (a picture thrown home, a swipe),
values come and go with the pictures that are out, and the viewer asks whether one of them still moves before it puts a picture
back. A step is never longer than the time that has really passed: the first frame after opening a dialog over a long page can
carry a time from before the press.

**Size:** the script is 6.2 KB alone and 11.6 KB with what it shares with other pieces (the dialog's modal, the kit's core),
minified and gzipped. The styles are 1.6 KB.
