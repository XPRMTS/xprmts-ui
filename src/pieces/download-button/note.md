# Download button

The fill tracks bytes received and the label changes to **Open** when the download finishes. The fill starts on the right in right-to-left layouts.

Press Download to start. The page gets `xpui-download-button-start` with one download in `event.detail`. Give its `signal` to the transfer and keep its callbacks together. A reply from an old download can't finish a new one.

- Call `progress(loaded, total)` with byte counts. Without a total, call `progress(loaded)`. The number beside Stop shows what arrived and the button stays plain.
- Press Stop to abort the signal and send `xpui-download-button-stop`. Download comes back as the colour recedes.
- Call `done()` when the file can open. Press Open to send `xpui-download-button-open`. The page opens the file.
- Call `fail(words)` with one sentence saying what went wrong and what to do. The colour holds for a moment and runs back. Press Try again to start fresh.

The handle also takes these calls for the current download. Its `start()` returns the current download or starts one without a press. Use `reset()` when the file changes.

The native progress bar reports received bytes to screen readers. The number beside Stop follows the animation.

Set the file size beside Download. Turn off Size known to leave it out. The demo assembles a text file in memory.

This uses our main button's markup, touch, light and springs. It follows corners, spacing, speed and accent. With less movement the fill lands at once. Without JavaScript the button stays disabled. Provide a direct file link alongside it for those visitors.
