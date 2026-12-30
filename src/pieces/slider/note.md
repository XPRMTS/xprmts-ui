# Slider

One bar, filled up to its one handle. Take hold, and the bar is blue from where you began to where your hand is: so you see how far you
have gone, and can go back. Drawn out further, the blue gets thinner where it began. Let go, and it closes after the handle.

It is the browser's own `input type="range"`, with the drawing over it. Its value, `min`, `max`, `step`, name, form, keys, and
what a screen reader does with it are the browser's. It is for an amount that people find by looking, such as a quality, a
volume or a number of days. For an exact number, use a field.

## Markup

Use [sliderMarkup](markup.ts) inside another component. It omits the auto-mount attribute, so mount it explicitly.

```ts
sliderMarkup({ name: "Duration", field: "days", value: 7, min: 1, max: 30, unit: " days", one: " day" })
```

| Option | Effect |
| --- | --- |
| `name` | Visible and accessible label |
| `value`, `min`, `max`, `step` | Initial value and range. The default range is 0–100 in steps of 1. |
| `unit`, `one` | Suffix, including any space. Use `one` for a value of 1. |
| `before` | Prefix such as `"$"` |
| `field` | Input name submitted with the form |
| `size: "slim"` | Narrower bar with the same 44px touch target |
| `disabled` | Shows the current value and prevents edits |
| `language` | Locale for the initial number. After mounting, the slider reads the page’s `lang`. |
| `extra` | Additional input attributes such as `id`, `form` and `aria-describedby` |

## Events and methods

Run this after the classic slider script loads.

```js
const slider = XPUI.slider.mount(document.querySelector(".xpui-slider"));
slider.root.addEventListener("change", ({ target }) => {
  console.log(target.valueAsNumber);
});
```

The input emits bubbling `input` events as its value changes. On release, it sends `change` if the value differs from the last committed value. Keyboard changes emit both events. Read the input for the current value even while the animated handle catches up.

To enforce a shared limit across two sliders, clamp `target.value` in an `input` listener. The handle follows the updated value without interrupting the drag.

- `slider.to(60)` sets the value without emitting an event. It ignores calls during a drag.
- `slider.refresh()` updates the display after you edit the input’s `value`, `min`, `max`, `step` or `disabled`. A form reset or return through browser history refreshes it automatically.

## Pointer and keyboard behavior

- Grab within 11px of the handle with a mouse or 28px with a finger to start dragging without a jump. A tap beside the handle can make a smaller adjustment.
- After moving more than 12px away, drag back within 7px of the starting value to snap to it. Snapping is disabled near the ends of the track.
- Escape restores the starting value during a drag or within 900ms of a keyboard adjustment. Outside that window, the enclosing dialog can handle Escape.
- Touch input waits for a horizontal drag or a completed tap so vertical scrolling still works.
- With a mouse or pen, the handle displays the value and the label shows a signed difference such as “+17%”. On touchscreens, slim sliders and bars narrower than 160px, the value stays beside the label.

## Accessibility and layout

- With a unit or prefix, `aria-valuetext` includes it in the spoken value. Reduced motion skips the animation. Forced colors use system colors. The track reverses in RTL layouts.
- With scripting disabled, the native range control appears without the number. If scripting is enabled but the slider script fails to load, or after `destroy()`, the drawing stops updating even though keyboard input still changes the native value.
- The value reserves space for the widest endpoint or the full change. It wraps below the name if the remaining space drops below 96px or 40% of the slider width, whichever is smaller.
- For a grid or flex column narrower than 200px, set `min-width: 0` on its child. In a scrollable panel leave 22–25px below the last slim slider for its touch target.
- The track uses a single gradient for the fill, change and empty sections. Translate by whole pixels to avoid soft edges. Set `--xpui-slider-glow` from 0 to 1 for a persistent glow. On a light background, only the blue band glows.
