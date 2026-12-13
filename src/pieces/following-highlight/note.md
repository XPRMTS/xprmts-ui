# Following highlight

One patch of light, a soft even plate in the accent, that goes from link to link under the pointer and goes out softly when the pointer leaves the group. It comes with two groups: a row of links and a list.

- Mount it on the surface, or on any element: each `.xpui-following-highlight__group` inside gets a patch of its own, and without groups the element itself is one. Links are `a[href]` and `button`, found each time, so a link added later is followed.
- A real pointer (mouse, pen) lights the link under it. The first link lights where it is; from then on the plate glides, and it runs until less than half a pixel is left. Leaving the group lets the light fade out where it stands.
- The keyboard moves it too: a link that takes the focus by key lights, and when the pointer leaves, the light goes back to the link with the key.
- A finger moves nothing: scrolling with a thumb lights nothing, and a tap goes to its link as always.
- Calls: `show(link, group)` puts the light on a link (both count from 0), `show()` lets it go back to the pointer or the key. The demo uses them.
- Words stay above the light, so no letter is covered. At another width, or with other words, a lit plate is on its link at once.
- Less movement: the light is on its link at once. Without JavaScript each link lights itself in place. Forced colors: no plate, an outline on the link.
- Follows corners (the plate has the row's corner), accent (and `strength`, how much of it), spacing and speed.

**Size:** the script is 4.1 KB with everything it shares (the springs), the styles 0.8 KB, minified and gzipped.
