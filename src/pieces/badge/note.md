# Badge

A small block that is as full as the thing is finished, and a word that says the same. When the state changes, the block parts
and its filled share runs to the new place, while a thin slice runs over the word: ahead of it the old one is already gone,
behind it stands the new one. Nothing around it moves. On the way to "Needs attention" the cut runs to the middle and closes
from above, from below and in between: what is left of it is the mark.

| State | Block | `badgeStates` |
| --- | --- | --- |
| Draft | A third full | `draft` |
| In review | Two thirds, in the accent | `review` |
| Ready | Full | `ready` |
| Needs attention | The library's one sign for it: the whole block with the mark cut out | `attention` |
| Archived | Full, in grey | `archived` |

Four states are four shapes, so the colour is never the only sign, and the word always says it too. Your own state takes a
`word`, a `share` from 0 to 1 and a `tone`, or `sign: true` for the sign in place of a share. Without either it is a fact, such as
a version or a size: the word alone.

```ts
badgeMarkup("draft", { draft: badgeStates.draft, ready: badgeStates.ready })
```

**Name every state it can show.** The badge has all their words in it and keeps the room of the longest, in any typeface and
without a script. That is why a row of them never wraps or jumps when one changes. Put a single one last on its line.
An `xpui-badge` goes around one or several; as a list it is a `ul`.

```ts
const badge = XPUI.badge.mount(element); // the same one, if the page has mounted it already
badge.to("ready"); // in a list, badge.to("ready", 2) is the third one
badge.state(); // "ready"
badge.reset(); // back to the states it was mounted in
status.textContent = "Ready"; // your page's own role="status", where a change matters
```

A badge is not a live region: a table of them would never stop talking. It is not a control either, so it has no hover, no
press and no focus. Change it only when something really changed. Where fifty change together, mount with `motion: "reduced"`.

- **Reduced motion:** the block and the word change at once.
- **Forced colours:** the system's ink in two strengths; the shapes stay, and the sign is a sign there too.
- **The sign** is 16px beside small type and 24 from `size` 1.35 on, so its mark stays sharp.
- **Without JavaScript** it is complete, and still.
- The word stands .6 of its own size from the block, 7.8px at 13px. A word is only broken where the place is narrower than it.
