# Stat card

Show a metric, its current value and a short description of the change.

- Name, number and change stand at the left edge, at rest too. Pointing at it, the keyboard being on it, or a tap brings the earlier value in beside the number, in quiet text with its date: its place is kept from the start, and it eases in over about 12px, whole at every frame. Nothing else moves and nothing is covered. Leaving puts it away; a tap again does too.
- Under the words stand two thin bars of true length, there at rest, in grey on quiet tracks: the larger value is the whole width, the other is true to it (1,284,930 against 1,147,259). The new one is a step stronger than the earlier one, so it is clear which is which, and both read against their track on light and dark. Pointing at it, the keyboard being on it, or a tap gives the new bar its accent, softly, and it goes back the same way, also when the pointer leaves halfway. The bars never grow, move or change size when pointed at. When the number changes, the bars move to their new lengths with it, ending whole.
- The card is one real button for that, with `aria-pressed`, so the tap and the keys work. A screen reader reads the earlier value with the card at all times.
- `set("1,291", "13% more than last week", { trend: "up", earlier: { number: "1,146", date: "Dec 5" } })` on the handle. The digits are our rolling number: only the ones that change roll. You write the number, so it has your separators.
- How it changed is said in words, and by an arrow that turns up or down: never by colour alone. The arrow has no colour, because up isn't good everywhere.
- A long number such as 1,284,930 is set smaller by the width of the card, so that it and the earlier one fit side by side from 256px.
- Less movement: the earlier value and the accent are there at once, and the bars take their new length at once. Without JavaScript the card shows the number and the words, and the earlier value stays away.
- Follows corners, spacing, speed and accent (the new bar when pointed at).
