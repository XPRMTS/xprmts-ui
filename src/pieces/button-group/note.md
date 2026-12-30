# Button group

Group two to four controls with a 4px inset. Use radio inputs for a single selection or separate buttons for independent actions.

- Choosing: arrow keys, the form value and `change` are the browser's own. Give every group on a page its own `name`.
- Doing: listen for `click` on each button.
- Give the group a name in `aria-label`. Keep the words short. Where there is no room, it goes on in a second row.
- It is for choosing and for doing, not for switching between views or pages.
- The mark of the chosen one glides to the next, so one choice is marked at every moment. `createGlide` from `src/behaviours/`
  moves it. At rest the stylesheet alone draws it: a form that is put back needs no script.
- Less movement: it is there at once. Without JavaScript too, and everything works.
- Follows corners, spacing and speed. The accent only in its focus ring.
