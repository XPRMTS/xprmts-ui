# Private balance

Hold the button to reveal the balance and release to hide it. For a persistent view, choose **Show**, then **Hide** when finished.

Supply a function that retrieves the balance on each reveal. The mask uses 14 bars regardless of the number of digits. While the value loads, the bars stay lit. The rolling digits are placeholders. The component removes the displayed value about 100ms after release.

Keep the amount out of the initial HTML and client bundle. Masking limits what bystanders see. The server must still authorize each request.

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
