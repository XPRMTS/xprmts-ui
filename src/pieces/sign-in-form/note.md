# Sign-in form

Email, password with Show and Hide inside the field, and our button, on one surface. Made of our form field and our button.

Show opens the password letter by letter, from the caret: each dot stands up into a lit blade, and the letter opens out of it. Hide
goes the same way back, also when it is pressed in the middle. The password is set in our even-width face, so dots and letters stand
in the same places and nothing in the field moves. It is the browser's own field all the time: value, caret, marked letters and
password managers stay as they are, and someone who types goes on typing. The letters that move are a drawing above it
(`src/behaviours/reveal.ts`): there for that half second, and silent for a screen reader. They are never written into the page. A
script that listens in on every canvas could still read them, as any script on the page can read the field itself. A dot always takes
the room of a letter, also where a system brings a dot of its own. Should the drawing fail, it goes, and Show and Hide work at once.

- It sends with `method="post"`. To do it yourself, listen for `submit`, call `preventDefault()`, then `setWorking(true)`, `done()` or `fail("Email or password is not right.")` on the handle. `reset()` takes all of that back.
- `submit` comes only when the browser finds both fields in order. Until then the first wrong one has the focus and says why.
- `autocomplete` is `username` and `current-password`, pasting works, and 28px in the field stay free for a password manager's icon. The password is hidden again before it is sent, by a press, Enter or the page's own `form.submit()`; not by a script that reaches for the prototype's `submit` itself, and not where the form has a `submit` of its own from the page, or a control of that name. It is hidden, too, when someone leaves the page or goes to another tab, or the window goes out of sight. While it is shown, a password that a script puts in its place is shown as well: the button says Hide. The eye that Edge puts into a password field is taken out, because Show does the same; without JavaScript it stays.
- The edge of the field in use is thicker at the caret, as in every form field. The address is `type="text"` with the email keyboard and the same check, see there.
- Two forms on one page need an `id` each in `signInInside`.
- Less movement: the letters and everything else change at once. Without JavaScript it is a plain form, and Show does nothing.
- Follows corners, spacing, accent and speed.
