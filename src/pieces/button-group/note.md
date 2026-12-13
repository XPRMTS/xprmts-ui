# Button group

Two to four buttons on one surface, 4px from its edge on all sides. Either one of them is chosen, with real radio inputs, or
each does something, with our bare button.

- Choosing: arrow keys, the form value and `change` are the browser's own. Give every group on a page its own `name`.
- Doing: listen for `click` on each button.
- Give the group a name in `aria-label`. Keep the words short. Where there is no room, it goes on in a second row.
- For switching between views of one thing use the segmented switch, for pages the tabs.
- The mark of the chosen one glides to the next, so one choice is marked at every moment. `createGlide` from `src/behaviours/`
  moves it, as in the segmented switch. At rest the stylesheet alone draws it: a form that is put back needs no script.
- Less movement: it is there at once. Without JavaScript too, and everything works.
- Follows corners, spacing and speed. The accent only in its focus ring.
