# Sidebar

One highlight does everything. At the page you are on it is shut: a slice at the end of the row, like the one on the main button. Point into the sidebar and it goes to that row and opens, and every letter turns exactly where the edge passes. It stays open for as long as you are in there. Choose, and it shuts on that row until you point at another. Leave without choosing, and it goes home and shuts. Meanwhile the current page keeps a lit sign and a stronger name.

The head is a row like the others. Press it and the edge comes in over the names and cuts them off. Press again and it uncovers them. Nothing fades, and the signs stay put. Folded, point at a sign, Tab to it or hold a finger on it to read its name in Tooltip. It hangs on the highlight and changes where that goes over from one row to the next. A finger can slide on and read the others, and lifting it chooses nothing. Escape puts a name away until you go to another row. With a name out, Escape always puts it away. The key itself is taken only when it is meant for the sidebar: focus inside it, or no focus anywhere while the pointer is on it. Otherwise a field, dialog or menu of the page still gets it.

## On your page

- For one surface with the page, put both in `<div class="xpui-sidebar__frame">` and give the page the class `xpui-sidebar__page`. A line stands between them and both are equally high. Without it the sidebar is a panel of its own.
- It takes 232px open and 56px folded at the usual spacing. In a narrow place set `--xpui-sidebar-wide`.
- Give each list a name. Keep the link names short enough for one line and use the same words in `aria-label`. Mark one link with `aria-current="page"`.
- The links work like any other links. When someone chooses one, `xpui-sidebar-here` says so with `detail.href`: let the page answer then. A click marks the new page at once and the event cannot be called off; if your page refuses it, call `sidebar.setHere` with the old `href` to go back.
- The piece also follows the hash, but only one that is exactly a link's own `href` (`#proofs`). Going back to no hash at all returns to the link the markup marked, but only if the hash it leaves was one of the links. Any other hash changes nothing. If your app changes pages itself, call `sidebar.setHere("/editions")` with the link's own `href`. That sends no event.
- The highlight counts only rows that are shown. Hide a link or a list, or take a link away, and the highlight follows its row. If the page hides the link of the current page, the highlight goes too until it is shown again. A row that the page's own stylesheet hides (a media query, say) is noticed only at the next pointer or focus event. A link added after mount is counted too, but it is not wired: mount again to make it a row of the sidebar.
- A press on the head sends `xpui-sidebar-toggle` with `detail.folded`. To remember the choice, have the page write `data-xpui-folded="true"` on the next visit. Read `sidebar.folded` or call `sidebar.setFolded(true)` to fold it without sending an event.

## On a phone

Put the same expanded navigation in Drawer's body. Use “Menu” for its opener and leave out the main action. Add `data-xpui-close` to each link so choosing a page closes the drawer. Mount both pieces. Drawer opens from below on a narrow screen, handles the pull and Escape, and returns the focus. Show only one copy of the navigation at a time.

## Details

- There is no dead strip: the rows share the line and the room between them and reach to the sidebar's edges.
- Held down, the whole highlight is one step lighter.
- Follows corners, spacing, speed and accent. With less movement the edge and the highlight change at once.
- Without JavaScript all the names stay in view, the links work, and the head is only the name.
