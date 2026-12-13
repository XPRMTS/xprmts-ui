# Type styles

The house's text styles, each one class on any element: display, four headings, a lead, body, small, a caption, a label, figures,
code and a quote. Sizes, weights, leading and tracking come from the type tokens, so a look, a display treatment or a
changed `--xpui-body-size` moves all of them together. **The piece's own values** are the steps for styles that have no token:
factors of `body-size` (1.25, 1.125, 1.0625, 0.875, 0.8125, and 0.875em for code), shares of `title-size` (0.75, 0.6, 0.5), offsets
from `body-leading` (0.35, 0.1, 0.15 less), the measures in the table, the room round code (0.1em by 0.4em), weight 400, and the
code corner (a third of the radius). `type-styles.test.ts` lists them, and a number outside the list fails the test. Copy stays in sentence case and the CSS sets the capitals.

| Class | What it is | Face and weight | Line |
| --- | --- | --- | --- |
| `xpui-type-display` | The headline, as the look sets it: the same declarations as `xpui-display` | `font-display`, from `display-weight` | Balanced |
| `xpui-type-h1` | The second size, `title-size`, in the headline's face | `font-display`, `title-weight` | Balanced |
| `xpui-type-h2`, `-h3`, `-h4` | Three steps down, in the reading face. Each is a share of `title-size` (0.75, 0.6, 0.5), held between a step from `body-size` (1.25, 1.125, 1.0625 times) and a top (1.75, 1.5, 1.25 times), so the poster-sized title of `credits` or `print` leaves them alone | `font-sans`, `control-weight` | Balanced |
| `xpui-type-lead` | The paragraph that opens a page: 1.25 times `body-size` | `font-sans`, 400 | About 57 characters (44ch), and `text-wrap: pretty` |
| `xpui-type-body` | Reading text: `body-size` and `body-leading` | `font-sans`, 400 | About 65 characters (50ch), and `text-wrap: pretty` |
| `xpui-type-small` | 0.875 times `body-size`, in second text | `font-sans`, 400 | About 65 characters (50ch) |
| `xpui-type-caption` | 0.8125 times `body-size`, in second text, for a few words under a picture | `font-sans`, 400 | About 52 characters (40ch), balanced |
| `xpui-type-label` | The mono line of data: `label-size`, `label-tracking`, in capitals, in second text | `font-mono`, `label-weight` | |
| `xpui-type-figures` | A number that runs or lines up: every digit one width. It takes the size around it, or the size of `h2` with `data-xpui-size="large"` | `font-sans`, `control-weight` | |
| `xpui-type-code` | Inline on `code`, or a block on `pre`. A hairline marks it where color is lost. A block wraps, so no line is cut off | `font-mono`, 400 | |
| `xpui-type-quote` | On a `blockquote`, with one hairline beside it and no italics. The source goes in `<footer class="xpui-type-quote__by">` | `font-sans`, 400 | About 57 characters (44ch) |

```html
<h2 class="xpui-type-h1">Say it plainly</h2>
<p class="xpui-type-body">Every line on the page is set from the same few styles, so they sit together.</p>
<p class="xpui-type-small">Page <span class="xpui-type-figures">3</span> of <span class="xpui-type-figures">12</span></p>
```

A class sets the look, not the level: use `h1` to `h6` for the outline of the page and a class for how it looks.

- **Measure.** A line is capped in `ch`, the width of a zero. In Inter 1ch is about 1.3 characters, so 50ch is about 65. `text-wrap:
  pretty` avoids a last line of one word where the browser supports it.
- **Text size.** The sizes are the tokens' own, in the units the look gives them. A page that changes its root size changes them
  only through the tokens it sets.
- **Spacing.** Every style has margin 0. The space between paragraphs and headings is the page's.
- **Color.** Ink is inherited, so a style works on a filled block: set `color: var(--xpui-on-block)` or `var(--xpui-on-accent)` on
  that block. Small, caption and label are in `bone-2`, and so on a filled block they need the same line.
- **Looks and treatments.** The display and the first heading follow `data-xpui-display`: under `credits` and `print` they are
  capitals in that face, at the size the treatment gives its title. The three other headings stay in the reading face and in a
  reading size, because those two faces are for a poster page.
- **Containers.** The piece is a container, so the display and heading sizes follow its width. On a page of your own put
  `container-type: inline-size` on the column, or they follow the screen.
- **Forced colors:** the hierarchy is in size, weight, face and capitals, so it stays. Code and a quote keep their hairline in the
  system's text color.
- **Reduced motion:** nothing moves, so nothing changes.
- **Without JavaScript** it is complete. There is no script of its own: the file is one empty mount, and a page can leave it out.
- Figures use Inter's tabular digits. Mono needs none.

**Not tested:** Firefox, print, and a screen reader on the catalog. The sizes under `credits` and `print` were looked at only in
Chromium. Text in right-to-left scripts and in languages whose letters are not Latin were not looked at, and Inter's subset in
`src/fonts` has Latin only.

**Size:** the script is 0.2 KB alone and 2.3 KB with the 2.1 KB that it shares with other pieces, minified and gzipped. The styles are 1.3 KB.
