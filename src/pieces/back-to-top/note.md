# Back to top
Our quiet button with a counter: how far down the page you are, in whole percent, in tabular figures. It comes once the page is one screen down (`after`, in screens) and goes soft again above that. Press it and the page runs back on the slow spring, the counter running down with it, and when it lands the focus goes to the top (the id in the link's `href`, `top` by default), so keyboard users start there. A run that someone stops leaves the focus where it is.

- Without a script it is the plain `<a href="#top">`. The script puts the button in its place (`data-xpui-ready`).
- The counter is `scrollTop` over the room to scroll, and changes at most every 120 ms, so it reads as numbers going by. It is hidden from a screen reader; the button's name stays "Back to top".
- A scroller of its own: `data-xpui-scroller="#reader"`. Empty is the page. Place it with your own CSS (`position: fixed` in a corner).
- It never takes a scroll that is someone else's: a wheel, a finger, a key, the scrollbar or a page that moved ends the run where it is.
- Less movement: the page jumps and the button comes and goes at once. Built on `button/inside.ts` and `markup.ts`; the slice is not used (quiet kind).
- The site's preview shows nothing until the page scrolls: nothing is there to go back to.
- Size, minified and gzipped: script 3.6 KB alone (the button's inside is counted with it), 6.9 KB with the 3.3 KB shared part; styles 0.5 KB. Budget 6 KB.
- Follows corners, spacing, speed and accent (it uses none of the accent).
