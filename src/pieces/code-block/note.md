# Code block

Copy a listing without the line numbers. Scroll long lines with a trackpad or touch, or focus the listing with Tab and use the arrow keys.

Serve the built files under `xpui/` on HTTPS or localhost and paste the HTML export into the page body. The export includes the styles and mounts the component.

- Generate the TypeScript example with `render(piece, {}, "html")` or the shell example with `render(piece, { language: "shell" }, "html")`.
- For your own listing, call [codeBlockMarkup](markup.ts) with the root, language and source text.

`XPUI.codeBlock.mount(root)` returns the mounted instance. Call its `copy()` method from a user action. Success highlights the listing and shows a check mark for 1.4 seconds. If the browser refuses clipboard access, the component selects the code for manual copying and shows a warning for four seconds.

The copy button announces the result. There are no custom events. Reduced motion skips the animation. Without JavaScript, the button stays hidden and the code stays selectable. Call `destroy()` to remove the behavior.
