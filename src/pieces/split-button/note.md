# Split button

The main button runs the current action. The adjacent menu lists alternatives. Choosing an alternative runs it immediately and makes it the new primary action. The previous action moves into the menu. The divider highlights while the menu is open or work is pending.

- `xpui-split-button-act` comes from the button and from the menu, with `detail.value`. Tell it how the work goes with
  `setWorking(true)`, then `done()` or `fail()`, as at the button.
- While one is under way no other can be chosen: the menu opens, and its rows are off.
- Put nothing in it that can't be taken back: choosing does it.
- It is as wide as its longest words, so it never changes size.
- The arrow has its own name ("More ways to save"). The menu's keys are the menu's own.
- Less movement: the words change at once. Without JavaScript the menu opens where the browser can place it, and does nothing yet.
- Follows corners, spacing, speed and accent.
