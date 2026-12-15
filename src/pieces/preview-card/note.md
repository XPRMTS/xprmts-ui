# Preview card

Rest on a link and its line fills with the accent, lifts off and opens into a piece of the page behind it. The line is never
broken: on the trail it is the height line, on the hours it lies under today, in the weather it goes along the hours of the day.
What lies under it on the page is a shade darker, and edge and shade come from the same points.

Go to the next link and the same window runs along. The next page comes in behind one straight cut, and the line goes up or down
along that cut to where the next page has it. Turned round halfway, the page goes back the way it came. Nothing fades, and the window
keeps one size. While it opens and closes the page stands still: only the window's edge goes over it.

- Pointer: the line takes about 160 ms to fill, and that is the whole wait. You can go onto the page, and a press on it follows the link.
- Finger: the first tap shows the page, the second goes there, on the link or on the page. A tap elsewhere closes it.
- Keyboard: it shows at the focus. Escape closes it and leaves the focus on the link. Enter follows the link.
- Screen reader: `text` is the link's description. The page itself is hidden from it.
- Less movement: the page is there at once. Without JavaScript the links are links.
- It opens upwards, and downwards where there is no room. The link's words are never covered.

`previewInside(items, links)` takes for each link `title`, `href`, `text`, `page` (markup over the shade), `ground` (markup behind it),
`shade` (markup that only shows below the line, such as bars) and
`line`: the points of the line across and down, as shares of the page, such as `"0 .9, .5 .2, 1 .7"`. The same x twice is an upright piece.
`links` is a row or a sentence with the same links in it, each made with `linkMarkup`. `point(0)` shows the first page, `point()` closes.

With `stands` the page has a room of its own above the links: it is open from the beginning, covers nothing, and stays on the last link.
The page stands in the middle for all of them, and only its foot goes to the link.

"Friday" is the marked day of the example, whatever day it is. Follows corners, spacing, speed and accent. The page's own type and
height stay as they are drawn.
