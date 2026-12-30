# Steps

Select **Next** to advance or a completed step to go back. The last action changes from **Finish** to **Done** when the sequence is complete.

Where the names have no room beside each other, the step you are on is wide and has its name, and the others show their
number. Press a number behind you to go back. One still to come shows its name beside it while you stay where you are: a
press shows it, and so does Tab, for as long as the focus stays there. With many steps a number is down to 24 px wide, less
than a finger's width.

```js
const steps = XPUI.steps.mount(document.querySelector(".xpui-steps"));

steps.root.addEventListener("xpui-steps-change", ({ detail }) => {
  showStep(detail.step); // your own work
});
```

- `steps.step` starts at 1. A press sends the new `step` and the previous `from`. Finish sends one more than there are steps.
- `steps.go(2, "Add the missing ZIP code to your address.")` takes Next away and says why under the bar. Going back keeps the
  message with Address. Call `steps.go(2, "")` when the address is complete. Calls from the page send no change event.
- `stepsInside(names, 2, "", { next: "Continue", finish: "Pay", done: "Paid" })` has other words. `false` in their place leaves
  out Next, for a page with its own way forward.
- The place you pressed stays Next until the pointer moves on, or for a second after a finger. So three quick presses are
  three steps, although Next has moved. Such a series stops at the last step: Finish takes a press of its own.
- `steps.preview(3)` shows another step's picture without going there: `step` and what takes a press stay where they are.
- With less movement it lands at once. Without JavaScript the names, the step you are on and what is missing are there, and
  nothing to press.
- It follows corners, spacing, speed and accent.
