# Badge

A small block that is as full as the thing is finished, and a word that says the same. When the state changes, the block parts
and its filled share runs to the new place, while a thin slice runs over the word: ahead of it the old one is already gone,
behind it stands the new one. Nothing around it moves. On the way to "Needs attention" the cut runs to the middle and closes
from above, from below and in between: what is left of it is the mark.

| `badgeStates` | Its word | Block |
| --- | --- | --- |
| `waiting` | Queued | A third full |
| `working` | Building | Two thirds, in the accent |
| `done` | Live | Full |
| `attention` | Needs attention | The library's one sign for it: the whole block with the mark cut out |
| `past` | Archived | Full, in grey |

The first four are four shapes, so the colour is never the only sign, and the word always says it too. The names say what a state
means, so any list can use them with words of its own:

```ts
badgeMarkup("waiting", {
  waiting: { ...badgeStates.waiting, word: "Draft" },
  done: { ...badgeStates.done, word: "Published" },
})
```

A state of your own takes a `word`, a `share` from 0 to 1 and a `tone`, or `sign: true` for the sign in place of a share. Without
either it is a fact, such as a version or a size: the word alone.

**Name every state it can show.** The badge has all their words in it and keeps the room of the longest, in any typeface and
without a script. That is why a row of them never wraps or jumps when one changes. On the page a word is the text of
`[data-xpui-state="done"]`: one that is longer than all the others needs more room, and moves what stands beside it.

**One that never changes** names only the state it is in, and then it is as wide as its word and leaves no hole in a sentence. It needs
no script: `badgeMarkup("working", { working: badgeStates.working })`, or "Can change" switched off before you copy it.

**Where it goes.** An `xpui-badge` goes around one or several. As a `span` it stands in a line: in a heading, a sentence, a cell,
beside a button. One that can change goes last there, so nobody sees the room it keeps. A list of them is a `ul`.

**Two sizes:** a block of 16px beside text, and with `data-xpui-size="large"` one of 24px beside a title. The sign is as large as
the blocks, and sharp at both. The words follow `--xpui-control-size`, the block does not: where you set that to 18px or more,
set `--xpui-sign: 24` on the badge.

```js
// in a <script type="module">, so that it runs after the badge's own script
const badge = XPUI.badge.mount(document.querySelector(".xpui-badge")); // the same one, if it is mounted already
const status = document.querySelector("#status");  // <p id="status" role="status"></p>

badge.to("done");              // in a list, badge.to("done", 2) is the third one
status.textContent = "Live";   // for a screen reader, where the change matters
badge.state();                 // "done"
badge.reset();                 // back to the states it was mounted in
```

A badge is not a live region: a table of them would never stop talking. It is not a control either, so it has no hover, no
press and no focus. Change it only when something really changed. Where fifty change together, mount with `motion: "reduced"`.

- **Reduced motion:** the block and the word change at once.
- **Forced colours:** the system's ink in two strengths; the shapes stay, and the sign is a sign there too.
- **Without JavaScript** it is complete, and still.
- **On paper** the blocks are printed, also where a browser leaves out backgrounds.
- The word stands .6 of its own size from the block, 7.8px at 13px. A word is only broken where the place is narrower than it.

**Size:** the script is 1.1 KB alone and 3.4 KB with the 2.4 KB that it shares with other pieces, minified and gzipped. The styles are 1.3 KB.
