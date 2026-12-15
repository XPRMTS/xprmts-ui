# Before and after

Two versions of one thing in one place, with an edge to draw across. The example is not two photographs: it is one small card made of our own pieces (a switch and a button), drawn twice, once in light and once in dark, and both halves work. What is pressed in one half is pressed in the other, so that they stay one thing.

- The edge itself answers the hand. Where the pointer comes near, the border between light and dark bends out to it and stays at it, as a string does under a finger; further away it lets go and is straight again. Pressed, it is caught: that place is exactly under the hand, the rest of the edge comes after it and is straight as soon as the hand rests. Nothing is drawn beside it and there is no handle. The border and the accent on it are one shape with hard sides: 1px on whole pixels at rest, 3px with a pointer near, 7px where it is held.
- What lies inside the bend is the other version, real and pressable, not a picture of it. At rest the two versions lie on each other to the pixel, so a word the edge crosses changes its colour in the middle of a letter and stays readable on both sides.
- A press on the button or the switch is theirs, also right under the edge. Only when it moves 4px sideways (a finger: 8px) does it carry the edge. On the bare ground beside the card the edge comes to the press.
- Under it lies a real `input type="range"` (0 to 100, the share of the width that the light version has) for the keyboard and a screen reader: arrows, Page up and down, Home and End. It says "Light 50 percent, dark 50 percent". Its ring goes round both versions, and shows only for the keyboard.
- `xpui-before-after-change` on the root (it bubbles) says where the edge was put (`detail.percent`). Handle: `value()`, `set(share)`, `reset()`.
- The edge is measured once when the size changes and when a press or the pointer arrives, never at each move. A finger scrolls the page up and down as always; sideways on the edge or on the bare ground it carries the edge.
- Less movement: the edge is at its place at once and never bends; only its thickness says that it is held.
- The two versions are drawn from the same markup, so nothing moves between them. The invented content is a reminder list; no people, no prices.
- Follows corners (the card and the box), spacing, speed and accent (the edge, and the keyboard's ring). Without JavaScript both versions stand half and half, and the range does nothing.
