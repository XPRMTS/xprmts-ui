# Password field

The browser's own password field in our form field, with Show and Hide in it. For a new password the rules sit below it and tick off one by one as they are met.

- **Show and Hide** work as in the sign-in form (`src/behaviours/reveal.ts`): each dot stands up into a lit blade and the letter opens out of it, from the caret, and back. The field is set in our even-width face, so nothing in it moves. Pressing the button keeps the caret in the field. It is hidden again as the form is sent, as the page is left, as its tab goes out of sight (somebody else may come by) and as the form is put back.
- **The rules** (a new password): at least 12 characters, a small and a capital letter, a number. Each has a step in the strip above the list: meeting a rule fills its step from the start and draws its tick; breaking it lets go the same way. The browser's own check holds the form back until all are met, and the sentence says the first thing still to do (`data-xpui-wrong` is rewritten with it). A screen reader hears "2 of 3 rules met" once the typing has rested, and each rule says whether it is met.
- **Caps lock.** The line below the field says "Caps lock is on" where it said the help, and takes it back. It is a live line, so a screen reader hears it.
- **Password managers.** `name="password"`, `autocomplete="new-password"` or `"current-password"`, `passwordrules` for the browsers that read it, and 28px beside the button stay free for a manager's icon. A manager that fills the field in is seen (`input`, `change`, and the page coming back).
- **The letters of a password** are in no element, attribute, message or event of this piece. The rules look at them and write only "met" or "not met". While they are shown they are a drawing that nothing reads; a script that listens in on every canvas of the page could hear them, as it can read the field's value.
- `check()`, `setWrong("This password was used before.")`, `measure()`, `setShown(on)`, `shown`, `update()` (after a script has set the value) and `hush(true)` (while it plays by itself) are on the handle.
- Less movement: the letters change at once, and the steps and ticks too. Without JavaScript it is a plain password field, and Show does nothing.
- Follows corners, spacing, accent and speed.
