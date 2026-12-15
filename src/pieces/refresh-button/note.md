# Refresh button

Press Refresh to check for updates. The arrow turns while the page checks. It slows to a stop upright and, in the same stroke, becomes a tick while the word “Updated” comes in along a cut. After a second it goes back to the arrow and “Refresh”. If the check fails the word is “Try again”.

Our quiet button keeps its light, focus and 44px target. The arrow stays beside the words. The longest label sets the width, even while another one shows.

```js
const refresh = XPUI.refreshButton.mount(document.querySelector(".xpui-refresh-button"));
refresh.root.addEventListener("xpui-refresh-button-check", () => {
  refresh.start(checkForUpdates().then(() => "Updated"));
});
```

- Pass a promise to `start`; what it gives is read out once, and the button shows “Updated” (a short word of your own is fine). A rejected promise shows “Try again” with a sentence underneath.
- Or call `const run = refresh.start()` and answer with `run.done(words)` or `run.fail(sentence)`. Say what went wrong and what to do in one sentence. The failure stays until the next check.
- A second press during the check does nothing. The first answer wins. `reset()` puts the button back and ignores late answers from that run. The handle's own `done` and `fail` answer the current check.
- Change `holdMs` to give the result more time; it is one second. The button is as wide as its longest word, so it never changes width. A longer result of your own goes in `.xpui-refresh-button__room` in the markup.
- A screen reader hears the result once, when it lands. The button keeps its name and reports when it’s busy.
- With less movement the arrow stays upright and the words change at once and the tick is there. Without JavaScript the button is disabled.
- Follows corners, spacing, speed and accent.
