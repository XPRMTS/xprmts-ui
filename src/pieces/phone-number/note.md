# Phone number

A phone number and its country in one block. The country is the colour at its start, and its code stands right in front of the digits.

- Press the country: the colour runs over the number and takes the code along, and the block opens into the list. Type three letters, another
  name ("uk", "usa") or a code ("49"), and press Enter. The colour always says which country Enter takes.
- The chosen country stands at the top of the list, and all the others follow by the alphabet.
- The digits stand at one place for every country, and the empty places show its groups. Their groups change while the colour covers them.
- Typing or pasting `+44 …` or `0044 …` changes the country, and the code leaves the field. After a shared code the area tells them apart: `+1 416` is Canada.
- What is wrong stands where the name of the field stands ("Add 1 digit"), once the field is left. The block keeps its height and width.
- A form gets the whole number under the field's name: `+14155550132`. A 0 written in front at home, as in 07700, drops out of it.
- `country` is the one it begins with, in two letters (`US`). `data-xpui-only="US CA GB"` keeps the list to those.
- On the handle: `value()`, `country()`, `set(text)`, `choose(iso)`, `search(text)`, `take()`, `close()`, `reset()`. The event
  `xpui-phone-number-country` has `detail.country` and `detail.value`.
- It counts digits for 46 countries and knows only the longest length for the others. It can't tell whether somebody answers.
- The browser's own undo doesn't work in the field, because the digits are written anew in their groups.
- Opens upwards where there is more room. Less movement: everything at once. Without JavaScript the field sends what was typed.
- Follows corners, spacing, accent and speed.
