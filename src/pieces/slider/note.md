# Slider

One bar, filled up to its one handle. Take hold, and the bar is blue from where you began to where your hand is: so you see how far you
have gone, and can go back. Drawn out further, the blue gets thinner where it began. Let go, and it closes after the handle.

It is the browser's own `input type="range"`, with the drawing over it. Its value, `min`, `max`, `step`, name, form, keys, and
what a screen reader does with it are the browser's. It is for an amount that people find by looking, such as a quality, a
volume or a number of days. For an exact number, use a field.

## What you write

`sliderMarkup({ name, value, min, max, step, unit, field })` from `markup.ts` writes one.

| | What it does |
| --- | --- |
| `name` | The words above it, and what a screen reader calls it |
| `unit`, `one` | Behind the number, with its space if it has one: `"%"`, or `" days"` and `" day"` for exactly one |
| `before` | In front of the number: `"$"` |
| `field` | The name that a form sends |
| `size: "slim"` | Smaller, for panels with many. A finger has 44px on both |
| `disabled` | Shows the value, and lets nobody change it |
| `language` | How the first number is written, as in the page's own `lang`. Then the script follows the page |
| `extra` | Anything else for the input: `id`, `form`, `aria-describedby` |

## What it tells the page

The native events come from the input and bubble: `input` while it moves, and `change` once it is let go, only if the value is
another one than you last heard of. With the keys both come for each press.

Your page can keep the value down while it moves, as when two sliders share 100: write the most that is allowed into
`target.value` in your `input` listener. The slider shows that, and the hand keeps hold of it.

```js
// in a <script type="module">, so that it runs after the slider's own script
const slider = XPUI.slider.mount(document.querySelector(".xpui-slider"));
slider.root.addEventListener("change", ({ target }) => {
  save(target.value); // your own work
});
```

| Call | What |
| --- | --- |
| `to(60)` | Moves it there. It sends no event |
| `refresh()` | After a script has changed the input's `value`, `min`, `max`, `step` or `disabled`: it stands there at once |

## In the hand

- A press on the handle doesn't move it, also a little beside it: 11px with a mouse, 28 with a finger. A press anywhere else
  brings it there.
- In the hand its middle is the value. What the number says is what you get when you let go, once the handle has arrived.
- The number runs with the handle, so on a quick pull both arrive together. The input and its events have the value at once.
- The old place holds it, 7px to either side, once you were 12px away. Nearer than that, a small change is free.
- Escape goes back to the old value while you hold it, and up to 900ms after a key. At any other time it is left to the dialog
  around the slider.
- Up and down on it still scrolls the page, and nothing in the slider moves. A finger counts once it goes sideways, or when it lifts after a tap.
- One number at a time: with a mouse or a pen the handle opens and carries the value, and beside the name stands how far it has gone,
  "+17%" or "-30 days". Under a finger, on the slim one and on a bar under 160px the handle stays narrow, and the value beside the name.
- What is added lies before the handle, what is taken away behind it, and the sign says it too: no color is needed to tell them apart.
- The name never moves: the number beside it has the room of its longest from the start.

## For everyone

- A screen reader hears the number with its unit (`aria-valuetext`), so "30 days".
- Without JavaScript the browser's own slider is shown in the accent, without the number. If only the slider's script is missing,
  or after `destroy()`, the drawing stays as it is: keys still change the value, and nothing shows it.
- A long name breaks beside the number, which keeps the room of its longest value. A number that leaves the name less than 96px, or 40% of a short slider, stands below it. So does one that would break a word of the name.
- Beside something that wants all the room it keeps 200px. In a grid or flex column that is narrower than that, give `min-width: 0` to
  the box that stands in it, and it gets as narrow as the column.
- The slim one catches a finger up to 22px below its bar, and 25px with little spacing. Leave that much under the last one in a panel that scrolls.
- It follows corners, spacing, accent and speed in the stylesheet alone. The bar stays 44px high whatever the spacing: that is the
  room for a finger.
- Right to left it runs the other way. Less movement: everything is in its place at once. Forced colors: the system's own.
- A form's reset and the browser's back button are followed.

## Its height, and its light

The whole bar is one box with one background: filled, blue and empty are stops in it, under one corner. So no part can be shorter than
another. The browser puts a box on whole pixels; only where a page shifts the slider by part of a pixel with `transform` its
outer row is a little soft, the same for all parts: shift it by whole pixels.

In the hand it gives a soft light in its own colors. A page whose slider stands for a light can have some of it always: set
`--xpui-slider-glow` on it, from 0 to 1. A dark bar on a light ground gives none, only its blue does.

**Weight**, gzipped: copied by itself 7.2 KB, with its stylesheet and the part that all pieces share.
