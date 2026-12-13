# Segmented switch

One setting with two to four choices, so one quiet surface. The chosen one is a plate in it, 4px from its edge; it glides to the
next choice, or comes along under the finger. The words stay where they are, on top of it, and each changes its colour as a whole.

It says how, not where: a list or a grid, PDF or PNG. For places to go to take tabs, for one thing on or off a switch, and from
five choices on a menu. Use words people know before they choose; an icon explains nothing on a phone. Don't put it
straight over a panel, where it would be taken for tabs.

They are native radio buttons, so everything that works with those works here: a `change` event, `FormData`, `form.reset()`,
`disabled` on one or all of them, and `checked` from your own script.

```js
const view = XPUI.segmentedSwitch.mount(document.querySelector(".xpui-segmented-switch"));
view.root.addEventListener("change", () => show(view.value));
```

| | |
| --- | --- |
| `view.value`, `view.index` | What is chosen: as a form sends it, and which one, from 0. Without a choice `undefined` and -1 |
| `view.select(1)` | Chooses the second one. Nobody is told, and the focus stays where it is |

## Keyboard and screen reader

WAI-ARIA radio group, by the browser itself: one stop for Tab, on the chosen one; the arrow keys choose. Write what is being set
in `aria-label`. If that stands on the page already, `aria-labelledby` with its id is better.

## Tap and drag

- A drag begins on the choice, after 4px. It stops at the ends, lands on the nearest choice that isn't off, and says so once, when
  it is let go. On the way the word over the plate takes its colour, and nothing is chosen yet.
- Along it is a drag; up and down still scrolls the page. A drag that the page takes over goes back to where it began.

## Room

- All parts are equally wide, as wide as the longest word needs. `data-xpui-fills="true"` makes it as wide as its place.
- Words that don't fit go on in a second line, and the block gets higher. Nothing is cut off.
- 44px high. `data-xpui-size="small"` is 36px for a toolbar, and 44px where a thumb has to hit it.
- The rooms round the plate and beside the words follow the spacing tokens, the height does not: it is for a finger.

## Good to know

- Two copies in one form have the same `name`, and a browser takes them for one group: only one of them could have a choice. The
  script gives the one it mounts first a name of its own, such as `view-2`. In a form that is sent, write two names yourself.
- Less movement: the choice is there at once.
- Forced colours: the chosen part stands in the system's highlight. With more contrast its word is underlined too.
- Without JavaScript it looks and works the same, without the drag and the movement.
- Inside another piece: `segmentedSwitchMarkup()` from `markup.ts`, and `mountSegmentedSwitches(root, signal)` from `inside.ts`.
