# Pagination

Every page is a thin blade in one row. Run a finger or the pointer along them and the page there opens and shows its number;
let go and you are on it. Between a row of buttons and a slider: the row is the map and the handle at once.

**Blades.** There are 24 at most, so up to 24 pages each has its own. With more, a blade stands for several: about 4 pages at
100, about 17 at 400, and sliding inside one runs through them. At 400 a finger lands near a page, not on it: finish with the
arrows or type the number. Blades wide enough for a number show it all the time, on the paler fill: up to 7 pages always, up
to 10 from 300px, 12 from 360, 15 from 440, 18 from 530.

**By hand.** A mouse click or a tap goes there. Sliding more than 110px above or 90px below takes it back, and so does a
scroll that starts on the row. Under a thumb the blade stands up 34px, and the room for that is kept from the start. A tap,
however short, shows its blade open for a fifth of a second; the page has changed by then.

**Keys.** One tab stop. Arrows one page, Page Up and Page Down ten, Home, End, or type a number (900 ms between figures). Moving
loads nothing: Enter goes, Escape returns.

**Addresses.** Every blade is a link, so Ctrl-click, the middle button and copying the address are the browser's. Write where
they lead on the root: `data-xpui-href="/list/{page}"`. The standard is `?page={page}`. A plain press sends
`xpui-pagination-change`, which bubbles, with `detail.page` and `detail.pages`, and loading the page is yours to do. With
`data-xpui-follow="true"` it then follows the link, by a real click on it, unless you call `preventDefault()` on the event.
`mount(root, { page, pages, href, follow, rise })` gives `go(page)`, `point(page)`, which opens a blade
without going there (`point()` closes it), and `page` and `pages`. `name` and `said` are the two sentences for a screen
reader, for another language: `"Page {page}"`, `"Page {page} of {pages}"`.

**With names.** `paginationMarkup({ names: [{ label, href }], page })` from markup.ts is a row of sections, each blade as wide as
its word. The addresses are yours, and `detail.page` says which one, from 1. If the row doesn't fit, it can be swiped: then
sliding scrolls and a tap picks. The edge always cuts through a blade, so it is clear that there is more, and what you are on
is brought into view after every choice. Inside another piece, mount it with `mountPagination` from inside.ts.

**In the page.** It takes the width it is given, and centres. The compact row needs 356px and no thumb; below that it is the full
layout, which works down to 280px. It follows accent, corner and speed while it is mounted. It doesn't follow the spacing: by
design its gaps are cuts, and cuts stay.

It is a `nav` with a name, an ordered list of links, `aria-current="page"` and a status line. Without JavaScript the same row is
laid out by the stylesheet, with links that work. Reduced motion: blades are in their place at once, and nothing flickers.
