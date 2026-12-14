# Count badge

A number on the corner of an icon button, or beside a label, that is struck on like a date stamp. When the number changes the
stamp lifts, its figure changes behind one straight edge, and it lands once. Nothing pulses, and it is never a ring or a glow at rest.

```html
<div class="xpui-count-badge" data-xpui-count="3" data-xpui-noun="unread">…</div>
```

- `data-xpui-count` is the number the server says, `data-xpui-noun` what it counts, in a word that does not change with the number ("unread", "new"). Each `xpui-count-badge__stamp` in the root shows the same number, and they land together.
- `set(7)`, `add(1)`, `clear()`, `count()` on the handle. `set(n, { say: false })` for a change nobody asked for. A number that is not one changes nothing. `xpui-count-badge-change` comes on the root with `detail.count`.
- Use `setMax(9)` to display 10 as 9+. The count stays at 10.
- The example's two buttons are real: a button inside it with `data-xpui-count-step="1"` adds that many, one with `"clear"` sets it to 0.
- One land for each change of what is shown, none when it is mounted. Past the largest figure (`max`, 99) it says "99+" and stays as it is, however much more is counted. The stamp keeps the width of that figure: nothing beside it moves.
- 0 hides the stamp softly, and it comes back by landing. A server that writes 0 also writes `data-xpui-empty` on the root and an empty `xpui-count-badge__said`, so it is hidden without JavaScript too; the script hides it from the first frame as well.
- A screen reader hears the new count with its noun once, politely ("3 unread"), after quick changes have settled for 0.6 s.
- Less movement: no lift and no edge. The figure is new at once and comes in by its own light.
- Without JavaScript the server's number shows, and a screen reader reads it with its noun.
- Follows corners, spacing, speed and color. Sizes (gzipped): the piece's own script about 1.1 KB; the classic file with everything it shares (the button, the turn, the announcer, the springs) 7.8 KB.
