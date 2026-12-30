# Switch

Use a native checkbox with `role="switch"`. Click anywhere on the label or focus the switch and press Space. A form can submit and reset the value without JavaScript.

## Save a change

Without a call to `until`, the switch accepts a change immediately. To wait for a server, pass a promise to `until` in the `change` handler. Load the switch script first, then run this example in a module script. Replace `/backup` with your own endpoint.

```js
const backup = XPUI.switch.mount(document.querySelector(".xpui-switch"));

backup.root.addEventListener("change", ({ target }) => {
  backup.until(save(target.checked));
});

async function save(on) {
  const response = await fetch("/backup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ on }),
  });
  if (!response.ok) throw new Error("Could not save the backup setting");
}
```

| Event | Result |
| --- | --- |
| Pending for 150ms | The status line updates and the indicator pulses. Faster saves skip the pending animation. |
| Rejection | The switch restores the last confirmed value without dispatching another `change`. The error remains until the next attempt. |
| Timeout | After `giveUpMs` (30 seconds by default), the switch shows a failure. A late result still counts if the user has made no further changes. |
| Another toggle while pending | A new `change` fires immediately. The switch ignores the previous promise, even if it resolves last. |
| `reset()` | The control discards the pending request and restores the last confirmed state. |

Setting `checked` directly updates the visual state. Follow it with `until` to track a pending save.

## Labels and initial state

Use `switchMarkup({ name, words, field, value, on, disabled, state, extra })` from `markup.ts`. Pass one line of text to `words`, or supply separate messages for `on`, `off`, `turningOn`, `turningOff` and `failed`. The last three have English defaults. Reserve the label-only version for changes that cannot fail.

All messages share the same space to keep the row height stable. Use the failure message to explain what went wrong and how to retry.

For server-rendered state, set `data-xpui-state` to `working` or `failed`. In the working state, `checked` reflects the requested value. After a failure it reflects the restored value.

## Interaction and accessibility

- Drag past the midpoint to toggle. A vertical swipe scrolls the page. In right-to-left layouts, on is on the left.
- Holding Space before the switch receives focus leaves the value unchanged.
- The status line announces pending, success and failure states. With reduced motion, the indicator stays still during a save.
- `switchTag` marks words of 14 or more letters with `data-xpui-long` so they can wrap. Add it yourself in handwritten markup. Set the page language for hyphenation.
- Disabled controls use a thin outline and a muted indicator. Forced colors use the system palette. Higher contrast strengthens the edges.
- Dragging and asynchronous feedback require JavaScript.
