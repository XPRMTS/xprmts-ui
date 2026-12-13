# Range slider

Drag the middle to move both ends together. A range of 20 to 60 goes as far as 60 to 100 and stays 40 wide.
Drag either handle to change the length. When the numbers come close they ease apart. You can drag the numbers too.

- This uses the slider's 44px bar, handles and springs. While you hold it, the part between the handles lights up from where you took hold, and goes out when you let go. With the handles close together the light fills all of that part.
- The scale runs from 0 to 100 in whole numbers. Set the least distance with `data-xpui-min-gap` or `mount(root, { minGap: 8 })`. The default is 4. At zero the values can meet. The handles always keep their order.
- Tab goes to From, then To. The browser's range keys move that end. Shift with an arrow moves both. Escape during a drag puts both back. A vertical swipe still scrolls the page, and nothing here moves: a finger counts once it goes sideways, or when it lifts after a tap.
- The numbers run with the handles, so on a quick pull they arrive together. The fields and their events have the values at once.
- A form sends `from` and `to`, each from its own named input. The scale is 0 to 100, set by the piece: it writes each field's limits so the ends keep their order and distance. Two values a server writes closer than the distance stay as they are, and the next move keeps it. The digits above the track are hidden from screen readers.
- With either input `disabled` the pair shows quietly, and neither a hand nor `move()` moves it. The browser's own keys still move an input that is on, by itself: to keep the pair still, disable both.
- Listen for `input` on either field as it moves. For one result when the range changes, listen on the root for `xpui-range-slider-change` and read `detail.from` and `detail.to`.
- `value()` reads both numbers. `move(30)` moves the start to 30 if there's room and takes the other end with it. It sends no event. After a script has set a field's `value` or `disabled`, `refresh()` draws it there at once. The next drag or key starts from the fields anyway.
- With less movement the handles and numbers land at once. Without JavaScript there are two independent native sliders. Check their order and distance when the form arrives.
- Follows corners, spacing, speed and accent.
