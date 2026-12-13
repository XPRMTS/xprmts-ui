# Motion switch

The library's own switch with one fixed meaning, **Reduce motion**. Turn it on and every moving piece on the site stops in the next frame and stays still, on every page, until the visitor turns it off. It starts from the device's own setting, and the line under its name always says where the state comes from.

| | Following the device | The visitor's choice |
| --- | --- | --- |
| On | Held still, as your device asks | Held still. Saved in this browser |
| Off | Moving, as set on your device | Moving. Saved in this browser |

The words follow the device's own name for the setting, so on means less, as on a phone or a Mac.

## What the page gives it

```html
<head>
  <!-- first thing in head, before any stylesheet: 217 bytes -->
  <script>(function(h){var c;try{c=localStorage.getItem("xpui.motion")}catch(e){}if(c!=="still"&&c!=="moving")c="device";h.setAttribute("data-xpui-motion-switch",c);if(c!=="device")h.classList.add(c)})(document.documentElement)</script>
  …links…
</head>
<div class="xpui-motion-switch" data-xpui="motion-switch">…</div>
```

The HTML export writes the head line for you, first. **It is part of the piece, not an option.** It puts the stored choice on the page before the first frame. Without it the switch still works, but a stored choice arrives with the deferred script, and a page that was held still moves for a few frames first (measured with the script 400ms late and no head line: 16 frames in Chromium and 8 in WebKit were not yet still, against 0 with it). A page that takes the files and not the export copies the line by hand.

## What it does

- **A choice wins both ways.** Without one, the device decides. With one, the choice does: held still on a device that asks for motion, and moving on a device that asks for less. `still` or `moving` on the html element is the choice, and the token sheet, `watchMotion` and the light's own rule all answer to it.
- **The press.** In the same task, before the switch's own handler: the choice is written, `still` or `moving` goes on the html element, CSS transitions that are already running are finished (only when stillness begins), and `xpui-motion-switch` goes out on the document. Pressed on, its own slice lands at once. Pressed off, it glides: it is the first thing that moves again.
- **Every piece hears it through what the library already has:** the token sheet's `html.still` block, `watchMotion`, springs that land on the change, the grain's `drop()`, the reveal. No piece needs new code. A transition of the page's own whose end ignores the tokens is why running transitions are finished: without that step one such probe ran on for 53 frames in Chromium and 55 in WebKit, and with it for 1.
- **Back to the device.** Setting the switch to what the device says removes the key, and the line says "as your device…" again.
- **Other tabs and the device.** Another tab's press is followed. While it follows the device, the device changing flips it by itself. With a choice made, the device changing changes nothing.
- **Copies agree.** Any number of copies on one page (a header and a footer) show the same state, and the page is told once.

## Stored where, and for how long

`localStorage`, key `xpui.motion`, value `still` or `moving`. No key means follow the device. Per site (origin), with no end date: until the visitor clears the site's data. A private window forgets it when closed. Safari deletes script-written storage after 7 days of use without a visit to the site, so there it lasts a week of absence. Where storage is refused (some private modes) the choice holds for this page, and the line still says "Saved in this browser" though nothing was kept. The only key it reads or writes; the style check lists that key and no other.

## Events

`xpui-motion-switch` on `document`, each time the page's stillness or the choice changes: `detail.still` (true when the visitor is held still) and `detail.choice` (`device`, `still` or `moving`). For a page's own video or canvas, which this never touches:

```js
document.addEventListener("xpui-motion-switch", ({ detail }) => {
  if (detail.still) video.pause(); // your own work
});
```

## Keys and a screen reader

All the switch's own: Tab reaches it, Space turns it, the whole row takes the press, the slice can be dragged, and a finger that moves up or down scrolls. Its accessible name is "Reduce motion" with the line, for instance `switch "Reduce motion Moving, as set on your device"`, and after Space `switch "Reduce motion Held still. Saved in this browser" [checked]`. The change is announced by the switch role itself. When the device flips it by itself, its status line says nothing.

## Reduced motion, forced colors, no JavaScript

It never moves anything while stillness is on. Forced colors are the switch's own: off is an outlined track, on is filled with Highlight. Without JavaScript it is not there, because a switch that can't do anything isn't shown. The device's own setting still holds through the token sheet. Until its script has set it, it holds its place unseen, so it never shows "off" for a page that is still.

## Cost

At rest: nothing. No frame callback and no timer, only listeners on the input, the media query and `storage`. Measured on the drawing, not again on this code: one press changes the token sheet's custom properties on the html element, which every element inherits: 1.4ms of style on a 114-element page, 87 to 126ms on one of 7080 elements, once. The site's own dark class toggle costs about the same there.

## Not tested

A real screen reader (only the accessibility tree in Chromium and WebKit), a phone, Windows high contrast (only Chromium's forced-colors emulation, and WebKit has none), Firefox, Safari's 7-day limit on storage, and a page whose own video or canvas listens for the event.

Follows corners, spacing, accent and speed, like the switch.
