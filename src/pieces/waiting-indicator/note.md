# Waiting indicator

For a wait that nobody can measure. It stands where the answer will be, names what is still missing, and has a thin line under the words with a short accent blade that runs along it and back.

- **`start()`** when the work begins. It shows itself only if the work lasts longer than `delayMs` (400 ms), so that what is quick never flickers: if `done()` comes first, nothing was ever shown and nothing was said. It keeps its room from the start, so nothing moves when it comes.
- **`done("Access checked")`** and **`fail("Could not check access")`** when it is over. The words are optional. Once shown it stays at least `leastMs` (600 ms), then the blade lands: it runs to the start and widens to the whole line, exactly, and stays as the record of how it went (the trouble color after `fail`). `reset()` takes it back.
- **It knows what is usual.** After `usualMs` (5000 ms; nought: never) the first words stay where they are and "Taking longer than usual" follows them. The blade lands exactly under those new words, from where it was, and stays there, breathing slowly. A screen reader hears the new words once. When the work is over the blade lands across the whole line as before.
- **A screen reader** hears one line, once: what it waits for, at the moment it shows itself, and then how it ended. The visible words are hidden from it, so nothing is read twice.
- **It runs only while someone can see it.** Out of sight the blade stops where it is and goes on when seen again. Less movement: the blade stands at the start, and the words say the rest.
- Where the drawing had a ring of ground color around the blade, there is none here: a shadow is not for what lies on the page, and the blade is cut by its line. A bare version has no words, and says "Loading".
- Follows spacing, accent and speed. Ignores corners: the line's corner is the small corner of the cut.
