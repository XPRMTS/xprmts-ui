# Breadcrumb

The way from the start page to this one: a list of links, and this page at the end, which is no link (`aria-current="page"`).

- Under 440px of its own width the steps in the middle wait behind one button, "Show the pages between". Pressed, they come back and the focus goes to the first of them. Nothing is cut: long names go on in the next line.
- The stroke between two steps is only to be seen. Where a line breaks there is none, neither at its end nor in front of the next.
- `breadcrumbMarkup(steps, here)` and `mountBreadcrumbs(root, signal)` put it into another piece.
- Less movement: they are there at once. Without JavaScript nothing folds.
- Follows spacing and speed. It has no corner, and the accent only in its focus ring.
