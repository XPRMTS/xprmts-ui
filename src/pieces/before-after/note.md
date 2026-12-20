# Before and after

Drag the divider across one lake at two times of day. The mountains and the boat stay in place. Day and Night show each side in full. The percentage shows how much of the left image is visible. Press it to center the divider.

Use the image button to choose two files together or one at a time. The first file goes on the left. Both images must decode before the scene changes. Images fit in the frame without stretching or cropping. Use the same aspect ratio and camera position for a precise comparison. Restore the landscape with the return arrow. The component keeps the files in the browser and releases their object URLs on restore or teardown.

Set `scene` to `card` to compare light and dark versions of an interface. The two switches share one state. Both Save buttons show the same simulated result.

- Drag horizontally or tap the artwork. A vertical swipe scrolls the page.
- Focus the slider and use the arrow keys, Page Up, Page Down, Home or End. The slider announces both shares.
- Call `set(0.75)` to show 75 percent of the left side. Read `value()` for a fraction or call `reset()` to center the divider.
- Listen for the bubbling `xpui-before-after-change` event. Its `detail.percent` is the left share from 0 to 100.

The edge bends at the pointer and straightens on release. The grip follows the same curve. Reduced motion uses a straight edge and immediate changes. Without JavaScript the scene stays split in half.
