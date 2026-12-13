# Text reveal

The letters look pressed into the paper. Ink fills them a line at a time, starting the next line just before it finishes the last one.

Put the piece on the words themselves. They keep the page’s type.

```html
<p class="xpui-text-reveal" data-xpui="text-reveal">We set each line by hand.</p>
```

For a heading followed by a paragraph, put the piece on their parent and give each one `data-xpui-ink`. Keep the paper color on the page behind the type. The example uses the page heading’s type and the library’s button.

- Words that start out below the screen wait, pressed, and get their first pass as they come in from the bottom: when they cross a line a tenth of the screen above its foot, or after 450 ms in view if they never get there (the foot of the page, a short scroll panel). Words already on the screen, above it or beside it when the page opens are left inked, and so are words you jump to with a link, find in page or the keyboard. This is the same rule as the kit’s scroll reveal and section title. Press **Again** for a pass at any time.
- `XPUI.textReveal.mount(element)` gives you `play()` and `finish()`. Calling `play()` during a pass lets it carry on.
- Three lines take about 900 ms at the usual speed. Even a long passage takes at most 1.4 seconds. A change of width or scrolling past the words finishes the pass.
- A temporary SVG filter takes the two fine edges from the letters themselves. The ink meets the pressed letters at a hard, straight edge that runs along each line. There’s only one copy of the words to select, find or read aloud.
- Without JavaScript, with less movement, in forced colors and in print, the words start out inked. Less movement follows the page as well as the system: `still` on the html element turns it on, `moving` turns it off.
- The ink follows speed. The example follows spacing, corners and accent too.

Gzipped (measured 2026-12-13), the script is 9.1 KB with the button and shared code (classic build; 12.7 KB as a module). The styles are 0.6 KB plus the button’s 2.6 KB.
