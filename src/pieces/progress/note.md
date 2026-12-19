# Progress

A bar for work that is under way, with its label and the number on one line above it. It is the browser's own `progress`, with
the drawing over it: its value, its name and what a screen reader says are the browser's.

- `set(0.4)` on the handle, a share from 0 to 1, as often as you like. Nothing is worked out for you: it shows what it was told. `set(null)` where the length is not known.
- The front end of the fill hurries to the new share, and the body of the fill follows more slowly, so the faster the share grows the longer the stretch between them. It settles when the body arrives. A share that falls takes both back together.
- The number is read from the front end in every frame, so number and bar say the same on the way too. "Done" comes when the fill is there, along one straight edge that goes the way the bar goes: never pale, and never both on each other. What a screen reader hears, and the value of the `progress`, is the share you told it, at once.
- At 1 the fill closes against the end of the track and "Done" takes the place of the number.
- Not known: one blade, as tall as the track, travels from side to side, and is whole at both ends. The words say "Working", so the blade is not the only sign.
- A screen reader hears label and number politely, once at the start of a change and then every ten seconds at most, always the newest. The end and "not known" are told at once.
- Each sample photo represents a quarter of the upload. The example resumes from the configured share. Replay starts a new batch.
- Pause stops the moving indicator even during preparation. Pass `{ paused: true }` as the second argument to `set` when your upload stops.
- Set `button` to false to keep only the progress bar. Connect your own transfer with `set(bytesSent / totalBytes)`.
- A share runs until less than half a pixel of the bar is left; nothing stops early and is set in one frame.
- Less movement: the fill is where it belongs at once, and the blade stands still in the middle. Without JavaScript it shows the share the page was sent with.
- Follows corners (the bar is 12px high, so a corner above 6px makes it round), spacing and speed. The accent is the front of the fill and the blade.
