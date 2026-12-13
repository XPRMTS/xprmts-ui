# Scroll area

A soft light sits on the edge that has more to read. When you reach the end, that light goes out.
Try the tall list or the wide table. Tab to the area and use the arrow keys, or scroll with a wheel or a finger.

Paste the HTML export into an empty page with the built files under `xpui/`. Replace the contents of `.xpui-scroll-area__content` and give the region a matching `aria-label`.
The classic script mounts it for you. `XPUI.scrollArea.mount(root)` returns the same copy. Listen for native `scroll` on `copy.view`. Call `copy.destroy()` to remove the lights and restore the scrollbar.

The panel follows corners, spacing, accent and speed. With less movement the lights change at once. Without JavaScript or in forced colors the browser shows its own scrollbar.

Gzipped sizes are 471 bytes of script, 2,630 bytes with the shared code, and 1,024 bytes of CSS.
