# Accordion

Paste the HTML export into an empty page with the built files under `xpui/` beside it. The included script mounts the FAQ.
Replace the questions in `summary` and the answers in `.xpui-accordion__words`. Keep a unique ID on each panel.
By default any number can stay open. Choose **One at a time** or give the `details` in one set the same unique `name`. Use a different name for each set.
Set `open` on a section to start it open. Change `details.open` and listen for `toggle` on the same element.
Click, tap, Enter or Space toggles a question even without JavaScript. The script adds Escape and a soft height change.
Reduced motion skips the travel. Corners, spacing, speed and accent follow the page.
`XPUI.accordion.mount(root)` returns the current copy. Call `destroy()` on it to leave the native sections as they are.
Gzip sizes for the script alone, with shared code and for the styles are pending a capped build.
