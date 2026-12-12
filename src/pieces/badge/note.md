# Badge

A small label that says one word or two. It has one ruled edge, and along the bottom of it the marks of a ruler, like the tag
beside a thing in a museum drawer.

Each kind is drawn differently, so it can be told apart without its colour, and the word always says it too.

| Kind | Drawn as | For |
| --- | --- | --- |
| `plain` | An edge | A fact: a version, a size |
| `solid` | Dark on light | The one you should see first |
| `live` | A lit edge and a small square | What is on now |
| `draft` | A broken edge | Not finished yet |
| `archived` | Faint and struck through | Put away, or over |

`tagMarkup(word, kind)` from `markup.ts` writes one badge. The `xpui-badge` around it holds one or several; here it is a
list, and around a single one it can be a `span`. A badge is not a control: it has no hover, no focus and no movement.

It needs no JavaScript. The module does nothing, and is there so that the piece mounts like every other one.
A struck word is not read out as struck, so the word itself has to say it: "Archived", not "Live" with a line.
