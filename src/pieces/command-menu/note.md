# Command menu

A dialog with a search line over a list of commands, in groups, with the keys that run them. Opens over the page with Ctrl K
(Cmd K on a Mac) or its button, or stands open in a place of its own.

- Ctrl K always opens it over the page, also where it stands open in its place. Escape, or the same keys again, closes it: the
  focus goes back where it was, and so does the menu. `shortcut: false`, or `data-xpui-shortcut="false"` on its root, switches the
  keys off, and then its button doesn't show them either. On a page with several menus only one should listen.
- One highlight glides between the rows and follows the typing; a word changes its ink exactly where the highlight covers it.
  Pointing, arrow keys, Page up and Page down all move the same highlight, and the focus stays in the search line. A menu that
  stands in its place lights nothing while the focus and the pointer are elsewhere.
- A command with a second step (`then`) turns the same panel into its choices: its name becomes a back button in the search line.
  Backspace on an empty line, or a press on that name, takes it back.
- It keeps the height it opened with: fewer rows, in a second step or while typing, stand at the top, and the keys stay at the foot.
- A list longer than its room has no scrollbar: the panel's own edge is thicker beside the part that is in sight, and lights up while
  it moves or is pointed at. It can be dragged, and pressed above or below. It takes no width.
- Scrolled by hand, the list comes to rest on whole rows, always on in the way the hand went, and never on a group's name alone.
  What is pointed at stays in sight: the highlight goes to the next whole row. A row reached by key stands clear of the fade.
- Recent commands move to the top the next time you open the menu. `recent` seeds them; the piece remembers nothing between visits.
- Typing finds every word, in any order, also in `words` that mean the same. The letters that matched stay as they are, the rest
  steps back. What has the words in its name comes first; what was found by one of `words` shows that word at its other end. Nothing found says so and offers "Clear search".
- A command's `keys` (`Mod+Shift+L`) run it while the menu is open or shut, so the caps shown are true. Without Ctrl,
  Cmd or Alt they would be typed into the search, so those are left out. A key is found by its place on the keyboard, so Alt
  on a Mac does not change it, but an Alt press that typed another character ("@" is Option+L on a German Mac) is left to the
  page: give commands Ctrl or Cmd chords, not Alt alone.
- Destroyed, it gives the markup back as it was written: the rows in their groups, nothing lit, no second step open.
- `xpui-command-menu-run` says which value was chosen (`detail.value`); `preventDefault()` keeps it open. `xpui-command-menu-point`
  says which one is pointed at, for a page that shows what it would do. Looking changes nothing.
- Handle: `open()`, `close()`, `point(value)`, `search(text)`, `into(value)`, `back()`, `describe(value, words)`, `values()`,
  `recent()`.
- A screen reader meets one combobox over a listbox, hears how many commands fit, and the focus goes back where it was.
- In forced colours the browser's own scrollbar is back, as it is without JavaScript.
- Less movement: everything lands at once. Without JavaScript the browser opens the dialog and the commands can be read, not run.
- Follows corners, spacing, speed and accent.
