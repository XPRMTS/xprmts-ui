# Page not found

The address is a sign, and only its wrong letters have come loose. In “invioces” the i and the o hang a little lower, and askew. Run over them and they swing, then come to rest. Point at the suggestion and they lift half way. Press it and they drop into their right places, the word is whole, the colour at the button’s end runs across it with “Open invoices”, and the page opens.

## On a page

`pageNotFoundInside(address, paths)` in `piece.ts` writes the inside of the section. Pass the path that was asked for and a list of the paths on your site, each starting with a slash. To write another address onto the sign later, call the mounted piece.

```js
const page = XPUI.pageNotFound.mount(document.querySelector(".xpui-page-not-found"));
page.set(location.pathname, ["/orders", "/orders/invoices/march", "/orders/invoices/april"]);
```

`data-xpui-example` on the section is only for trying it: the word comes right, no page opens, and after a moment or with the next press it begins again. Leave it off.

## What comes loose

The first part that no path shares stands large. A suggestion takes at most two steps: two letters that trade places, a letter too many, a letter missing, or a wrong one. The rest of the path has to match, and the link is always one of your own paths.

- Letters in the wrong order both hang, and change places.
- A letter too many or a wrong one hangs, and falls off the sign. The right one comes in from above.
- Where a letter is missing, the one behind the gap hangs. It moves over and the missing one comes in.
- With no suggestion the whole word hangs, and the button leads to the start page.
- A word of more than 20 letters, or in a script whose letters join, hangs and changes as a whole.

## Good to know

- The address is read as text, without a query or a fragment. A screen reader gets the heading, the whole address and the question once.
- The press takes about a third of a second. Ctrl or Command opens the page in a new tab, as any link does.
- With less movement the letters hang still and the link opens at once. Without JavaScript they hang there too, and the link works.
- The sign follows corners and spacing, the movement follows speed, the button follows accent.
