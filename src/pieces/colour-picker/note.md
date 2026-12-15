# Color picker

Half a fan of paper strips, as from a paint shop. It parts where your hue is, and there one strip lies open as a fold: gray is its crease, and both its edges are in full color, like the strips next to them. From the middle outwards it goes from dark to light. One cut runs over the whole fan. On one side of it a color can be read as text on this page, on the other it can not.

- Press any field of the fan and you have that color, also from gray, black or white. Keep the hand down and the fan turns with it, all along the arc. Nobody has to hit a strip: hues run on between them.
- The closed strips always keep their full colors. They are the way back.
- Drag in the fold for strength and lightness. The fields are only the picture. Every color between them is there, and where the ring stands is the exact one. Pull past the fold's edge and the same drag goes on into the next hue, and from then on the fan turns with the hand, both ways.
- With a finger, a tap puts the ring under it. Once the finger drags, the ring goes 36px further out, so that you see it meet the cut.
- Cross the cut and three things change at that moment: the sample “Aa” comes apart on one slanted line, the number passes 4.5, and “readable” gives way to “too pale”, or to “too dark” on a dark page. Within about 4px of the cut the ring rests on its readable side. A little more pull and it crosses. Keys never stick. The crease and full strength hold the hand a little in the same way.
- The cut is worked out with the library's contrast calculation, from the page's real ground. When that changes, by a theme button, the system's setting, an accent or another box round it, the number, the word, the sample and the cut are right in the same frame, and the color you chose stays. Where one hue takes over from the next it is rounded a little. The number is always exact, from the bytes you can copy.
- Type `#1a2b3c`, `1a2b3c` or `#abc`. Press Enter or leave the field, and the fan goes there. A mistake stays there to fix, and the last good color stays too. Clear the field and leave it to get that one back.
- Hue, strength and lightness are three range inputs with the browser's arrow, Page, Home and End keys. For the hue the focus ring is round the open strip, for the other two round the sample.
- Copy takes the six-digit hex. Where the browser has an eyedropper, a second button picks a color from the screen.
- The starting color follows the accent until you choose one. A gray keeps its hue. Black and white keep the strength too.

`xpui-colour-picker-change` gives the page `detail.value` when you let go, step with a key or accept a code. The form sends it as `colour`. The handle has `value()`, `hue()`, `turn(degrees)` and `reset()`.

The fan is one canvas, drawn only while something moves. One number parts it, so no strip ever closes before another opens. With less movement it is there at once. Without JavaScript you can still type and select the code. The code in `colour.ts` is the arithmetic, `fan.ts` the picture, `parts.ts` the page around it.
