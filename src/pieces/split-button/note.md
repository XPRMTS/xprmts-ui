# Split button

Our button with a second part that opens our menu: one block with a line in it, and the line is what moves. While there is
work, or the menu is open, it stands up in the accent. What is done grows out of it into a plate under the word, and settles
back into it. The front of the plate is soft on its way, so no edge runs under the word. What you choose in the menu is done at
once: the other words go out of its way, its row flies up, becomes that same plate and goes into the line. All of that takes
about a third of a second. It stays there as the main action, and the one that stood there takes its place in the menu.

- `xpui-split-button-act` comes from the button and from the menu, with `detail.value`. Tell it how the work goes with
  `setWorking(true)`, then `done()` or `fail()`, as at the button.
- While one is under way no other can be chosen: the menu opens, and its rows are off.
- Put nothing in it that can't be taken back: choosing does it.
- It is as wide as its longest words, so it never changes size.
- The arrow has its own name ("More ways to save"). The menu's keys are the menu's own.
- Less movement: the words change at once. Without JavaScript the menu opens where the browser can place it, and does nothing yet.
- Follows corners, spacing, speed and accent.
