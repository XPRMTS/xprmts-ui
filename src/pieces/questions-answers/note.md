# Questions and answers

Select a numbered question to read its answer. Opening or closing an answer does not call a page scroll method.

- Below 640px, a plus marks a closed question. The answer opens below the question. Select the minus to close it.
- At 640px or more, arrows point to the answer panel. The panel reserves space for the longest answer.
- The component uses its own width. When the width changes during a transition, the component finishes the transition immediately.
- Use the arrow keys, Home or End to move focus. Use Enter or Space to select a question.
- Each button sits in a heading. Set `data-xpui-level` from 1 to 6 to change the heading level. The default is 3.
- Use `answersMarkup([{ question, answer }], { open: 0, name })` for custom content. An answer can contain a string or an array of paragraphs.
- Give each list a unique `name`. Without JavaScript, the browser uses native `details` and `summary` elements.
- Use `open(2)` to show the third answer. Use `close()` to close it. The method `opened()` returns the current index or -1.
- The event `xpui-questions-answers-open` reports the same index in `detail.index`.
- Browsers that support `beforematch` can open a hidden answer when you search the page.
- Reduced motion skips transitions. The layout mirrors in right-to-left text.
- The method `destroy()` restores the native elements and keeps the current answer open.
