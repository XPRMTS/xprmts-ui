# Rolling number

A number whose digits roll to the new value. Only the ones that change move, and a longer number opens room for its new digit first.

- `set("1,307")` on the handle, or `set(1307)`. You write the number, so it has your separators and decimals. Keep the number of decimals the same.
- More rolls forward, from 9 straight on to 0, and less rolls back. Below zero the digits go by themselves: from -3 to -2 they say less, so they roll back.
- Set it again while it rolls, and it goes on from where it is, at the speed it has. `value()` is the number it goes to.
- Only a digit that rolls is soft above and below. Commas, points and signs never are, and at rest nothing is. Put the unit or the currency beside it as text of your own.
- A screen reader hears the last number politely, once it has stood for 700 ms, and never the digits on their way.
- Less movement: the new number is there at once. Without JavaScript it's plain text.
- Follows speed. Its corners, spacing and accent don't exist: it's only digits.
