# Button

Plain until you press it. Then the fill warms outward from the exact point you touched, like paper held near heat, and
cools from the edges in when you let go. A quick tap warms only the place it landed. From the keyboard it warms from the
middle.

It is a native `button` (WAI-ARIA button pattern). The click is the browser's own and never waits for the heat.

| Kind | For |
| --- | --- |
| `main` | The one thing to do in a view: the accent fill |
| `quiet` | Everything beside it: an edge and no fill |
| `bare` | What should hardly be seen: words only |

## Working

`mount(root).setWorking(true)` shows the working words, keeps the width, keeps the focus and takes no press until
`setWorking(false)`. Both wordings stand in the markup (`__working` and `__label`), so the width is there from the start.
It sets `aria-busy` and `aria-disabled`. What a screen reader should hear when the work is done is the page's to say.

## Inside another piece

`buttonMarkup({ label, kind, size, state, working, className, extra })` from `markup.ts` writes a button without the
`data-xpui` hook. The piece around it mounts it with `mount` from `button.ts` and destroys it with itself.

## For everyone

- The small size looks 36px tall and takes a 44px finger.
- Reduced motion: the whole fill is warm while you hold, with no spreading. The working fill stays still.
- Without JavaScript it is a plain button with its hover and focus styles.
