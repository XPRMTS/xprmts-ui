# Pagination

Reads like a counter: 07 of 24. Step with the two arrows, or type a number and go straight there. The figures that change
roll over, the last one first, up when you go on and down when you go back. The page has already changed by then.

- A number out of range goes to the nearest end. Something that is no number changes nothing.
- In the field, Enter goes, Escape puts the number back, and the up and down arrows step.
- At an end the arrow there is `aria-disabled`, not `disabled`, so the focus stays where it was.

`mount(root, { page, pages, zeros })` gives `go(page)`. Every change sends `xpui-pagination-change`, which bubbles, with
`detail.page` and `detail.pages`. Loading the page is yours to do.

It is a `nav` with a name, and in it a form with a text field and native buttons. A status line says "Page 8 of 24" after
each change. Reduced motion: the number changes with no roll.

Without JavaScript it is still a form. Enter sends `page=12`. The arrows send the page they stand on and `step=1` or `step=-1`:
add the two.
