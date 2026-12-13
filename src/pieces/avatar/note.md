# Avatar

A person as a picture, or as letters where there is none. Several lie in a stack, the first in front, and "+3" says how many are behind the fourth.

- **Press a stack and it opens:** the faces slide apart, each one whole, and the name and the state come out under it. The ones that "+3" stood for come from behind the last face. The first face stays where it is, so the next press in the same place closes it again. Escape and a press beside it do too.
- The open list lies over the page, and nothing around it moves. Where the window is narrow it has more lines, and a long one scrolls: from the keyboard with the arrows, Page Up and Down, Home and End, while the focus stays at the stack.
- The letters always lie behind the picture: they show while it loads, and when it is missing or broken.
- `avatarBlock(people)` writes one person or a stack. With the name beside it, `avatarBlock([person], true)` and `avatarWords(name, "online")`, only the written one is heard.
- A person's `state` is online, busy, away or offline: the library's status light, beside the name with its word, or in the corner of the face. It stays on the face as the stack opens. Leave `state` out where you don't know.
- `set("busy")` on the handle changes it, `set("busy", 2)` for the third one in a stack. Beside a name a screen reader hears the change once, as "Ada Lunmoor: Busy". A stack stays quiet: its button says everybody with their state. `open()` and `close()` do what a press does.
- Each face has a thin edge in the colour of the page. On a card, set `--xpui-avatar-ground: var(--xpui-surface)` around it.
- A picture fills its square and is cut at the edge if it isn't square itself.
- Less movement: it is open at once. Without JavaScript the browser opens it, below the stack where it can. Two stacks on a page then need an `id` each, the fourth thing you give `avatarBlock`, or the second one opens the first one's list.
- Follows corners, spacing and speed. The accent only in its focus ring.

**Size:** the script, with the status light's inside, is 6.6 KB alone and 13.1 KB with the 6.5 KB that it shares with other pieces, minified and gzipped. The styles are 2.1 KB, and the status light's 1.2 KB.
