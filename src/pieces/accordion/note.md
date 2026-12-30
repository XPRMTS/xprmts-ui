# Accordion

Each question is a native `<summary>` inside a `<details>` element. Clicking, tapping, Enter and Space work without JavaScript. The script adds Escape and animates changes in height unless reduced motion is enabled.

For a standalone page, paste the HTML export into the body and place the built files under `xpui/` beside the page. Replace the questions in `summary` and the answers in `.xpui-accordion__words`. Keep each panel’s ID unique.

- By default, several panels can stay open. Choose **One at a time** or give the `details` elements in a group the same `name`. Use a different name for each group.
- Set the `open` attribute to expand a panel initially. To change it later, set `details.open` and listen for `toggle` on that element.
- `XPUI.accordion.mount(root)` returns the current instance. Call `destroy()` to leave the native controls in place.
