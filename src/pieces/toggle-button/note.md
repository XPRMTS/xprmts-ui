# Toggle button

Press once to turn it on. Press again to turn it off. The label stays put and the color rises under it.
Paste the HTML export into an empty page with the built files under `xpui/`. The classic script mounts it automatically.
The editor has Bold, Italic and Mute. Choose the Mute preset for one button.

- Each button starts at its own `aria-pressed`. Set it to `"true"` or `"false"` to change it silently.
- A click, Enter or Space sends one bubbling `change`. Read `event.target.value` and `event.target.getAttribute("aria-pressed")`. To try the optional connection, add `function applySetting(name, on) { console.log(name, on) }` alongside it.
- `XPUI.toggleButton.mount(root).destroy()` restores the starting states. Without JavaScript the settings stay visible and disabled.
- Follows corners, spacing, speed and accent. With less movement the fill changes immediately.
- Gzipped script size is 1,704 bytes alone and 6,377 with shared code. Styles add 452 bytes.
