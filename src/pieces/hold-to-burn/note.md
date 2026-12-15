# Hold to burn

A card with its button inside, for something that should not happen by accident. Hold the button, and the card burns away around your
finger along one uneven edge. Let go before the end, and it heals. Hold to the end, and it is gone; "Put it back" brings it.

Nothing happens by itself: untouched, the card stands whole and waits. **One press alone never deletes anything,** whatever it is made with.

```js
// in a <script type="module">, so that it runs after the piece's own script
const piece = XPUI.holdToBurn.mount(document.querySelector(".xpui-hold-to-burn"));

piece.root.addEventListener("xpui-hold-to-burn-done", () => deleteIt()); // the moment to delete, and never before
piece.root.addEventListener("xpui-hold-to-burn-back", () => bringItBack());

piece.burn();  // burns it, as after the second press
piece.reset(); // puts it back, from anywhere: also after work that went wrong
```

| `data-xpui-state` | What it means | In the button |
| --- | --- | --- |
| `rest` | Whole | Hold to delete |
| `held` | Somebody holds, and it burns | Keep holding |
| `tap` | Let go within 350 ms, for 2.4 s | Hold longer to delete |
| `stopped` | Let go later, for 2.4 s | Stopped, nothing deleted |
| `armed` | Pressed once without holding, for 5 s or until the focus leaves | Hold to delete, and below it "Press again to delete" |
| `run` | Burns after the second press | Deleting |
| `gone` | Deleted | Put it back |

**Events** on the root: `xpui-hold-to-burn-start`, `-progress`, `-heal`, `-done` and `-back`. Each says in `detail.progress` how far it is, 0 to 1.

**It heals when** you let go, move more than 24px off the button, press Escape, or change to another window or tab.

**Under a finger** nothing shows for the first 120 ms, and a swipe that begins on the button scrolls the page. A thumb that rolls a little goes on holding.

**With keys:** hold Enter or Space. A key that is still down when the card is gone doesn't put it back.

**For whoever can't hold:** "Delete without holding" below the card takes two presses, at least 0.4 s apart. The second one burns the
card, and one more press, or Escape, stops it. A screen reader's or a voice's click on the button does the same, and what changes is said.

**Settings:** how long to hold (1.5 s, never under half a second), whether it can be put back, the buzz on a phone, how uneven the edge is.

**What it follows from the page:** corners, spacing, speed (healing, the light, the words) and the accent (the button and the focus
ring). **Never the speed:** how long to hold. That is there for safety. The edge, and the flat fill that runs into the button as you hold, have the color for trouble.

**Size:** at least 256px wide, best at 314. The words and the button stand on one margin of 16px, two steps of the page's spacing.
With large corners it grows for both.

- **Reduced motion:** the hold is as long. There is no edge; the card turns paler as you hold, and is whole at once when you let go.
- **Forced colors:** the card and the buttons have a line, and the edge is the system's highlight.
- **Without JavaScript** the card stands there without its buttons: nothing offers to delete what it can't.
