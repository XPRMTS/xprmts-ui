# Private balance

An amount that is there and kept from you, behind a row of blades. Hold the button, and they light up under your finger. Keep holding,
and they close one after another, and in their place the figures turn and settle, from the first to the last. Let go, and they turn
back into blades. "Show" beside the label does the same without holding, until you press "Hide".

**The real amount is nowhere on the page while it is hidden,** and gone again a moment (about 0.1 s) after somebody lets go: not in the text, not in an attribute, not for a screen reader, not on
paper. Give the piece a function and not the amount, and it isn't in your script either: the function is asked each time somebody
holds or presses "Show", and its answer is forgotten as it is hidden. While the answer is on its way the blades stay lit. There are 14 blades at every width and for every amount, so they don't even tell how long it is, and
a figure that still turns is an invented one. That is also why the amount can't be written into the markup: there is no attribute for
it. Don't put it into the page's source yourself either.

```js
// in a <script type="module">, so that it runs after the piece's own script
// first delete data-xpui-sample from the markup: it stands for the sample amount
const balance = XPUI.privateBalance.mount(document.querySelector(".xpui-private-balance"));

balance.set(() => readBalance()); // asked only while somebody looks. It answers "$1,234.56", at once or as a promise
balance.show();                   // until hide(), or until the focus leaves
balance.hide();
```

The amount is a text as it is to be read, so currency, commas and decimals are yours. One that is too long for the line is set smaller. Before there is
one, or after `set()` without any, the button says "Nothing to show yet".

| `data-xpui-state` | What it means | In the button |
| --- | --- | --- |
| `rest` | Hidden | Hold to see it |
| `held` | Pressed, for less than 250 ms: the blades light up, and the amount is not on the page | Hold to see it |
| `open` | Held, and shown | Let go to hide it |
| `tap` | Let go too soon, for 2.2 s | Keep holding to see it |
| `kept` | Shown with "Show" | Shown until you hide it |
| `none` | There is no amount yet, for 2.2 s | Nothing to show yet |

**Events** on the root: `xpui-private-balance-show` and `xpui-private-balance-hide`. Neither says how much it is.

**When it hides by itself:** the moment you let go, move more than 24px off the button, press Escape, leave the piece with Tab,
change to another window or tab, or take it off the page. Letting go brings the blades back softly. All the others take the amount off at once.

**Under a thumb** a small drift doesn't end it, and a swipe that begins on the button scrolls the page and shows nothing.

**With keys:** hold Enter or Space. A screen reader hears the amount only after someone asked for it with a key or with "Show".

**What it follows from the page:** corners, spacing, speed (settling, going back and the light), and the accent (the light, the lit
blades and the figures that turn). **Never the speed:** the 250 ms before it opens. They are there so that a tap shows nothing.

**Size:** at least 256px wide, best at 314, and 176px high at every width. The words, the amount and the button stand on one margin
of 16px, two steps of the page's spacing. With large corners it grows for all of them, so that none is cut off.

- **Reduced motion:** the amount stands there at once, and so do the blades, without the light under the finger.
- **Forced colors:** the card and the button have a line, and the blades are the system's gray.
- **Right to left:** the label and "Show" change sides. The amount is always written from left to right.
- **On paper** there is the label alone, unless the amount is shown just then.
- **Without JavaScript** there is the label, the blades and "Turn on JavaScript to see it". No amount, and no button.

It hides an amount from whoever looks over your shoulder. It is no protection from someone who uses the same browser: they can
hold the button too.

**Size of the files:** the script is 6.2 KB with what it shares with other pieces, minified and gzipped. The styles are 1.9 KB.
