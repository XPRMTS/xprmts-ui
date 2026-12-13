# Navigation menu

The row of links at the top of a site, and one panel for all of them. The panel is a composed card: a line with the name and one
short fact, rows with a title and a sentence, and one action at the foot. It goes from word to word and changes its size on the way.

**The line.** It lies under the word of the page someone is on. Point at a word and it runs to the panel and opens out along its
top edge. Close the panel and it goes home. Choose another page and home is there. `lit` is its colour, so it follows the accent.

- **An entry** is a link, a word with `panel: { fact?, rows: [{ label, text?, href, here?, tag? }], foot? }`, or a word with a few plain `links`.
- **Pointer:** a panel comes after 60 ms (`restMs`). On a slant to a row, the words in between don't take over (`aim.ts`). It goes 160 ms after the pointer has left.
- **Press, finger and keys:** a press opens and closes, and one that a press has opened stays. Enter, Space and arrow down open it, the arrow keys go through the rows, Tab goes on as everywhere, Escape closes and the focus is on the word again.
- **No edge cuts a word.** The ground is one element without a clip. The words stand where they belong and are seen only as far as the ground is under them.
- **Below a bar:** the panel stands 8px below the nearest element around it with `data-xpui-bar`, else below the row. Give every navigation on a page its own `id`.
- **The page someone is on:** a pressed link is marked at once, and `xpui-navigation-menu-here` says so, with `href`. If that press leads away and Back wakes the old page up, the old mark is there again and is told the same way (`href` is null where no link here goes to that page). A site that changes pages by itself can call `setHere(href)`. The markup says it with `here`.
- **Stands open** (`data-xpui-stands="true"`): the panel is on the page below the words, and one is always open.
- Where the row does not fit, use the header: its phone menu has the same rows.
- In a low window the rows scroll, and the action at the foot stays in reach.
- Less movement: everything is there at once. Without JavaScript the browser opens each panel by itself, where it can place it.
- Follows corners, spacing, speed and accent.

**Size:** the script is 10.4 KB with everything that it shares with other pieces, minified and gzipped. The styles are 2.4 KB.
