# Badge

A small block that is as full as the thing is finished, and a word that says the same. When the state changes, the block parts
and its filled share runs to the new place, while a thin slice runs over the word: ahead of it the old one is already gone,
behind it stands the new one. Nothing around it moves. On the way to "Needs attention" the cut runs to the middle and closes
from above, from below and in between: what is left of it is the mark.

| State | Default label | Shape |
| --- | --- | --- |
| `waiting` | Queued | One third full |
| `working` | Building | Two thirds full in the accent color |
| `done` | Live | Full |
| `attention` | Needs attention | Exclamation mark cut out of the block |
| `past` | Archived | Full, in gray |

## Choose the states

Pass [badgeMarkup](markup.ts) the initial state and every state the badge can display. You can reuse the shapes with your own labels.

```ts
badgeMarkup("waiting", {
  waiting: { ...badgeStates.waiting, word: "Draft" },
  done: { ...badgeStates.done, word: "Published" },
})
```

For a custom state, set `word`, a fill fraction `share` from 0 to 1 and an optional `tone`. Set `sign: true` to replace the fill with the attention mark. Omit both `share` and `sign` for a plain text label such as a version number.

Wrap a single badge in `<span class="xpui-badge">`. For a list, use `<ul class="xpui-badge">` and wrap each badge in an `li`. If the state never changes, pass just one entry, e.g. `badgeMarkup("working", { working: badgeStates.working })`. This takes only the width of the current label and needs no script.

## Change the state

After the classic badge script loads, update the badge and announce important changes through a separate `<p id="status" role="status"></p>`.

```js
const badge = XPUI.badge.mount(document.querySelector(".xpui-badge"));
badge.to("done");
document.querySelector("#status").textContent = "Published";
```

- `badge.state()` returns the current state name. In a list, `badge.to("done", 2)` updates the third badge and `badge.state(2)` reads it.
- `badge.reset()` restores the states from the initial mount.
- The badge is passive. It has no keyboard focus or live region, so a table full of badges can update without announcing every row. For bulk changes, use `motion: "reduced"` when mounting.

## Layout and accessibility

- Labels share a grid cell, with only the active label exposed to assistive technology. Replacing a label with a longer one after rendering can widen the badge.
- The block is 16px wide, or 24px with `data-xpui-size="large"`. The gap is 0.6em. If you set `--xpui-control-size` to 18px or more, set `--xpui-sign: 24` on the badge.
- Reduced motion updates the block and label immediately. Forced colors preserve the shapes using system colors. The initial state remains readable without JavaScript, and the stylesheet requests exact colors when printing.
