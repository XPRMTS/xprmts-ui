# Rating

Slide across the five flames. Each one rises from its foot on its own spring. A half gives you a low flame.
The lightest point sits under your finger. Leave the row and your score comes back.

- Press the first half of a flame for half a point or the second half for a full point. Whole steps give the full point on either side.
- Press the same score again to clear it. On the keyboard, use the arrows to step and Space to clear.
- The form sends `rating`, from 0 to 5. Zero means no rating. The slider says “3.5 of 5” or “No rating”. A preview leaves its value alone.
- The page can listen for `change`. Call `preview(4)` to point at four and `preview()` to go back.
- `ratingTag(root, { average: 4.2 })` shows a read-only average: the number to one decimal place, and the flames to the nearest half, so that a small rest never shows as a pebble. It needs no script and sends nothing. No rating shows a dash.
- Without JavaScript you get the browser's own slider. With less movement each flame lands at once.
- The row follows the shared spacing, speed and accent. The keyboard ring follows the corners.
