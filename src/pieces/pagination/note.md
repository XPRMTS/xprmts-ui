# Pagination

Every page is a thin blade in one row. Run a finger or the pointer along them and the page there opens and shows its number;
let go and you are on it. Between a row of buttons and a slider: the row is the map and the handle at once.

**Blades.** There are 24 at most, so up to 24 pages each has its own. With more, a blade stands for several: about 8 pages at
200, and sliding inside one runs through them. Blades show their numbers all the time, on a paler fill, for as long as each has
room: up to 9 pages always, up to 12 from 298px, 16 from 394, and 24px more for each page after that.

**An exact page.** The number in "Page 90 of 200" is a field. While you type, the row opens where you would land; Enter goes,
Escape or leaving takes it back, and too high a number is the last page. Its edge is thicker at the caret, as in every field. Pressing the blade that stands open goes there too. The
number keyboard of an iPhone has no Enter, so there closing it goes, also after a scroll, and a tap anywhere else takes it back.

**By hand.** What you see is what you hit: once the pointer has rested for 90ms it is read from the row as it is drawn. A mouse
click or a tap goes there, and after a click the new page stays open under the mouse until it leaves. Sliding more than 110px
above or 90px below takes it back, and so does a scroll that starts on the row. Under a thumb the blade stands up 34px, and the
room for that is kept from the start. A tap, however short, shows its blade open for 150ms; the page has changed by then.

**Keys.** One tab stop for the row. Arrows one page, Page Up and Page Down ten, Home, End, or type a number (900ms between
figures). Moving loads nothing: Enter goes, Escape returns.

**Links.** Every blade is a link, and choosing one follows it, as it does without a script. Ctrl-click, the middle button and
copying the address are the browser's. A page that loads its own content listens for `xpui-pagination-change`, which bubbles and
has `detail.page` and `detail.pages`, and calls `preventDefault()` on it: then nothing is followed. If your page writes the new
address, the row goes along with Back and Forward and sends nothing. If it doesn't, Back belongs to something else, and the row
stays where it is. The address has to be exactly that of the page's link: with one more parameter or a `#` behind it the row
stays too, and your page calls `go(page)` itself on `popstate`. So does a page that writes the address long after the choice, for
browsers without the Navigation API.

**Addresses and numbers** come from your markup: the page is the link with `aria-current="page"`, the number of pages is the
number of links, or past 24 the number after "of", and the pattern of the addresses is read from the links. To say it yourself,
write `data-xpui-page`, `data-xpui-pages` and `data-xpui-href="/list/{page}"` on the root: those win. Addresses that show no
pattern, such as `?offset=20` or letters, are never guessed: the row then offers only the pages that have a link, Back and Next
included, the number is plain text instead of a field, and the console says so. If your addresses have a pattern with the
page in it, write it, or the rest can't be reached by the row.

**From code.** `mount(root)` gives `go(page)`, which shows a page without an event and without following its link;
`setPages(number, "/list?colour=red&page={page}")`, for a filter that leaves fewer, with its new addresses, or without them if
they stay the same; `point(page)`, which opens a blade without going there, and `point()` closes
it; and `page` and `pages`. `name`, `said` and `asks` are the sentences for a screen reader, for another language:
`"Page {page}"`, `"Page {page} of {pages}"`, `"Page, of {pages}"`.

**With names.** `paginationMarkup({ names: [{ label, href }], page })` from markup.ts is a row of sections, each blade as wide as
its word. `detail.page` says which one, from 1, and choosing the one you are on leads there again. If the row doesn't fit, it can
be swiped: then sliding scrolls and a tap picks. The edge always cuts through a blade, so it is clear that there is more, and
what you are on is brought into view after every choice. Inside another piece, mount it with `mountPagination` from inside.ts.

**In the page.** It takes the width it is given, and centers. From 560px on, without a thumb, it is one line, with a row of 30px
a page and 400 at most; narrower it is the row with the words below, down to 280px. It keeps the room for the blade that stands
up inside itself, so nothing around it is covered: `--xpui-pagination-rise`, 8px. It follows accent, corner and speed while it is
mounted, and a changed corner costs no layout. Spacing changes the gap between the controls and the page strip. For named pages, it changes the padding around each label.

It is a `nav` with a name, an ordered list of links, `aria-current="page"` and a status line. Without JavaScript the same row is
laid out by the stylesheet, with links that work, and the number is plain text. Reduced motion: blades are in their place at
once, and nothing flickers.

**Size:** the script is 6.4 KB alone and 13.1 KB with the 6.6 KB that it shares with other pieces, minified and gzipped. 3.7 KB of the shared part is the marker at the
caret, which every piece with a field has. The styles are 3.2 KB.
Alone it is above the 6 KB for a piece that moves: typing an exact page, addresses read from the links, and Back take the room.
