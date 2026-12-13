# Error signal

Two fields and a button on one surface. A field that finds something wrong does not shake. Its light drops for one beat, like a
loose bulb, and comes back in the colour of trouble with the reason under it. Made of our form field and our button.

The dip is the edge's own colour, and the ring's where the field is in use: down for about 160 ms and back to what it will stay. The box,
the letters and everything below stand still, nothing is drawn over or behind a letter, and there is no glow or shadow. The marker at the caret drops with the edge. A field that is not in use turns orange after the form field's usual wait, and the dip waits as long, so it is seen on the way. The sentence comes in the line the field keeps for it, with the form field's own timing. Every new sentence dips once: a second one while the first is
under way begins it again, and never stacks.

- The form needs the class `xpui-error-signal`, which the dip is written for. The button `xpui-error-signal__send` is optional: without it `setWorking`, `done`, `fail` and `reset` leave the button alone.
- The browser checks: `required`, `type`, `pattern`, and its `setCustomValidity`. The sentences are the form field's: `data-xpui-missing` and `data-xpui-wrong`. The first wrong field gets the focus. Without JavaScript the browser shows its own messages.
- `aria-invalid` and `aria-describedby` follow the value after every way it changes: a key, leaving the field, `reset`, the Back button, and a script (`check(name)` after setting a value). The sentence is read out once, politely.
- Any form with form fields works: `mount(form)` takes every `.xpui-form-field` in it. `errorSignalInside(id)` in `markup.ts` writes the two fields and the button.

## Calls

`mount(root)`, or `XPUI.errorSignal.mount(root)` with the classic script, gives:

| Call | What it does |
| --- | --- |
| `setError(name, sentence)` | The field with that `name` says what only the page knows, and dips. The next change in it takes it back. No sentence: taken back now. An unknown name throws |
| `check(name)` | After a script has set the value: asks the browser, says what it finds, gives whether it is in order |
| `fail(name, sentence)` | The button is ready again, and `setError` for that field |
| `setWorking(on)`, `done()` | The button's own |
| `reset()` | As if nobody had sent it. What was typed stays |

Every id has to be there once on a page: give `errorSignalInside(id)` another `id` for a second form.

## Less movement

No dip: the edge changes colour at once, as in every form field, and the sentence is there with it.

## Sizes

Script (`error-signal.ts`, gzip): about 0.4 KB of its own on top of the form field, the button and the shared part, which together are 11.6 KB; 12.2 KB as the classic script. Styles: 0.4 KB gzip.
