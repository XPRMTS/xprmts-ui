# Task list

Select a task to mark it complete. The strike starts where you pressed and extends across the title, including wrapped text. The row moves to the bottom after you leave it.

- Each row is our checkbox. Press Space to check it. The task waits for both the pointer and the focus to leave. Tab goes on to the next box.
- Undo puts the last task back where it was. Press the button or use Ctrl+Z or Command+Z with focus in the list. Undo stays for six seconds by default (`undoMs`) and stays while it has focus. You can always uncheck the task yourself.
- The form sends each checked value under `done`. The input's `data-xpui-order` is its original place, starting at zero. Listen for `xpui-task-list-change` to get `detail.value` and `detail.done`, including after Undo. The handle has `undo()`.
- Less movement puts the line and the rows in place at once, with the same wait for the pointer and focus. Without JavaScript the checkboxes and the line still work. The count, Undo and sorting stay out.
- Follows corners, spacing, speed and accent.
