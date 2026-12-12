# Card

A picture, a title and some words. Point at it and the picture's own colours spill a little past its edge, like a
projector lamp that strikes, dips and holds. There is no box unless you ask for one, and the picture is shown whole, at its
own shape. It is never dimmed, tinted or cropped: all the light falls outside it.

## The light

`light.ts` draws the picture into a canvas 24 pixels wide and brings every pixel over 0.6 oklch lightness down to it, with
its hue kept. The stylesheet blurs that canvas behind the picture. So the light on the left is the colour of the left edge.
A picture from another site that does not share its pixels (no CORS header) gets the glow of the look instead.

## The link

The title holds the link, and the link covers the card. A screen reader hears one short link and not the whole card. Another
link inside `__text` lies above it, so links are never nested. For a card that leads nowhere, leave the `a` out.

## For everyone

- A mouse lights it by pointing, a keyboard by focus. A tap lights it too, and the lamp goes out once it has caught.
- A finger that scrolls past puts it out at once.
- Reduced motion: the light is there or not there, with no flicker.
- Without JavaScript it is the picture, the words and the link, with no light.
