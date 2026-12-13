# Load more

A list on one surface, with how far you are at its foot: "Showing 16 of 40", a hairline that grows with it, and our quiet button.
The press is the browser's own and raises `xpui-load-more-ask`. The rows are yours: add them to the list, then tell the handle. The new rows open one after
another, so the foot is pushed down and never jumps. The focus stays on the button, nothing scrolls, and at the end the button
rests ("That is all") and the count says "All 40 shown".

```js
const more = XPUI.loadMore.mount(document.querySelector(".xpui-load-more"));
more.root.addEventListener("xpui-load-more-ask", async () => {
  more.setWorking(true);
  try { await addRows(list); more.done(); } catch { more.fail(); }
});
```

| Call | Does |
| --- | --- |
| `setWorking(true, share?)` | The page has begun. The button says "Loading" and takes no second press, and keeps the focus |
| `done()` | The rows are in the list. It counts what is there, the new ones open, and at the end the button rests |
| `fail()` | Nothing was added. The count says "Could not load more.", the button "Try again" |
| `reset()` | Counts again, as if nothing had been asked |

- The list has the last word: `total` (`data-xpui-total`, 40) is only what the count measures against. More rows than that and "All" counts them.
- `loadMoreInside({ rows, total, href })` in `markup.ts` writes the inside. A row is `<li class="xpui-load-more__row">` with a `__title` and a `__line`.
- Without JavaScript the button stays hidden and there is a link to the next page (`href`, `?page=2`). The count and the hairline are true as written.
- Less movement: the rows are there at once.
- Follows corners, spacing, speed and accent (the hairline and the focus ring).
- Events: `xpui-load-more-ask` on the root (bubbles), each time the button is pressed and takes the press. A click on a row or the count is not one, and neither is a press while it works or after the end. Listen for it, not for `click`.

**Size:** the script is 0.5 KB gzipped beyond the button's 6.1 KB (6.6 KB with it); the styles are 0.9 KB.
