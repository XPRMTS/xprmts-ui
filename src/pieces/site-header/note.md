# Header and phone menu

Name on the left, the navigation and one button on the right, on one surface. Under 720px of its own width the links go into a
menu that opens over the page, exactly where the header is.

- The navigation is the piece of that name: its panels stand 8px below the whole bar, which says so with `data-xpui-bar`.
- The menu is the browser's own `dialog`: the focus stays in it, Escape, the backdrop and every link close it, the page behind does not scroll, and the focus goes back to the button.
- It has the same rows, with title and sentence. What is behind one word stands as a group of its own, so nothing opens twice. A page that is chosen in one is marked in both.
- Both copies of the button carry `data-xpui-does="main"`: listen for `click` on the root and ask for that.
- Give every header on a page its own `id` in `headerInside`.
- The menu grows out of the header and back into it, solid all the way. Words come when its edge has passed them, and are gone before it comes back. Less movement: it is there at once. Without JavaScript the menu button does nothing, so a page for everyone has its links in the footer as well.
- Follows corners, spacing, speed and accent.

**Size:** the script is 13.5 KB with the navigation and everything shared in it, minified and gzipped. The styles are 1.2 KB, without those of the navigation and the button.
