# Code block

Copy the code and the numbers stay in the margin. Scroll long lines with a finger, trackpad or arrow keys after Tab.
For an empty page, serve the build under `xpui/` on HTTPS or localhost. Paste the HTML export into the body. It includes the styles and mounts itself.
Generate the two exports with `render(piece, {}, "html")` and `render(piece, { language: "shell" }, "html")`. For your own listing use `codeBlockMarkup(root, language, source)` in the definition.

| Call | Result |
| --- | --- |
| `XPUI.codeBlock.mount(root)` | Gets the mounted block. Use `destroy()` to take it down. |
| `copy()` | Call from a press. Success tints the code and shows a check for 1.4 seconds. A refusal selects the code for manual copying and shows a warning for 4 seconds. |

The copy button announces the result. There are no custom events. Reduced motion skips the travel. Without JavaScript the button stays hidden and the code stays selectable.
Follows corners, spacing, speed and accent. Gzip sizes for the script alone, the bundled script and the styles are unmeasured because the capped build could not start.
