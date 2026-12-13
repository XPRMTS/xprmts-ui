# Header and phone menu

The header shows the site name, navigation links and a primary action. At 720px or less, the menu button replaces the links and action.

- Each header needs a unique `id` in `headerInside`.
- With two to four named groups, the menu shows section buttons. It opens the section that contains the current page. Direct links stay visible.
- Select a section to see its links. The desktop navigation and phone menu mark the same destination.
- The dialog opens over the header. Near the bottom of the screen, it moves up to make room for the links.
- Escape, a click outside the menu, the close button or a destination closes the dialog.
- The shadow and backdrop fade as the menu closes. The dialog keeps focus and the scroll lock until the transition ends. Reduced motion skips the transition.
- Both primary buttons have `data-xpui-does="main"`. Listen for their clicks on the header.
- Use `open()` and `close()` on the mounted header to control the menu. Use `destroy()` to remove the listeners and release the page.
