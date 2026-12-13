# Sign-in form

Email, password with Show and Hide inside the field, and our button, on one surface. Made of our form field and our button.

- It sends with `method="post"`. To do it yourself, listen for `submit`, call `preventDefault()`, then `setWorking(true)`, `done()` or `fail("Email or password is not right.")` on the handle. `reset()` takes all of that back.
- `submit` comes only when the browser finds both fields in order. Until then the first wrong one has the focus and says why.
- `autocomplete` is `username` and `current-password`, pasting works, and 28px in the field stay free for a password manager's icon. The password is hidden again as it is sent.
- Two forms on one page need an `id` each in `signInInside`.
- Less movement: everything changes at once. Without JavaScript it is a plain form, and Show does nothing.
- Follows corners, spacing, accent and speed.
