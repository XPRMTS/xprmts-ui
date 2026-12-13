# Tabs

Several places, one of them open. The names stand on one quiet surface, and the open one has a plate, 4px from its edge. What it
shows is a surface of its own, 8px below. Open another one, and the plate glides there under the names, while the contents change
softly: the old ones go, then the new ones come, in about 150ms.

Tabs say where you are. For a setting, such as list or grid, take the segmented switch: it has no panel.

| | |
| --- | --- |
| `tabs.open(1)` | Opens the second one. The focus stays where it is, and nobody is told |
| `tabs.index` | Which one is open, from 0 |
| `xpui-tabs-change` | A visitor has opened another one: `event.detail` is `{ index, from }` |

```js
const tabs = XPUI.tabs.mount(document.querySelector(".xpui-tabs"));
tabs.root.addEventListener("xpui-tabs-change", ({ detail }) => remember(detail.index));
```

## Keyboard and screen reader

WAI-ARIA tabs pattern: `tablist`, `tab`, `tabpanel`. Write a name for the row in its `aria-label`.

- The row is one stop for Tab, on the open one. The next Tab goes into its panel.
- The arrow keys go round, Home and End to the ends. On a page written from the right the left arrow goes on.
- An arrow opens the tab at once. With `data-xpui-opens="enter"` it only goes there, and Enter or Space opens it: for contents that
  take a while to load.

## Room

- From 520px of room on each tab is as wide as its words. With less they share the width. `data-xpui-share="true"` makes them share
  it always. It is the room of the tabs that counts, not the window.
- More tabs than room: the row is swiped, the open one always comes into view with a piece of its neighbor, and the page never
  scrolls with it.
- The panel is always as tall as the tallest contents, so nothing below it ever moves. If one tab is far taller than the rest,
  let that one scroll inside, or don't use tabs.
- The rooms round the plate, beside the names and in the panel follow the spacing tokens. The row stays 44px high, for a finger.
- The tabs take the width they are given. In a row of other things, give them one.

## Links

Each tab is a link to its panel, so it can be opened in a window of its own, and an address that ends in `#files` opens that
tab. Give the panels ids that say what they are. Two copies may have the same ones: the script tells them apart.

- Fast keys: the last one wins.
- Less movement: the next one is there at once.
- Forced colors: the open tab stands in the system's highlight.
- Without JavaScript all panels stand one under the other, and the row goes to them.
- Inside another piece: `tabsMarkup()` from `markup.ts`, and `mountTabs(root, signal)` from `inside.ts`.

## Not tested

In a real browser: the row's overflow on a page written from the right, WebKit (Safari), and a swipe on a phone.
