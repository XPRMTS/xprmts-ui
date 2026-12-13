# Article grid

The newest article leads. Its date sits on a heavier line that ends in a slice of color.
Point at the lead or focus its link and Card straightens the line in the picture so you can
read the sections and their reading times. The grid itself stays still.

## On your page

Inside the `.xpui-article-grid` root, put the list from `markup.ts` under your own heading.

```ts
articlesMarkup(articles, { compact: false, level: 3 })
```

Give each article a `date` like `2026-12-10`, a `title`, a short `text` and an `href`.
If you include a `picture` in Card's line format, only the lead uses it.
`level` sets the heading level for every title, from 2 to 6. It defaults to 3.
An impossible date throws a `RangeError`. An empty list leaves the space empty.

## Three steps

1. The lead takes the full width until the grid has three columns. Then it takes two columns and two rows.
2. The next two articles are seconds. They sit beside each other in pairs and stack beside the lead on a wide page.
3. Everything older is a brief with a smaller title.

The sample shows six articles. Set `count` from 1 to 6 to show fewer.
The `card` preset uses `count: 3` and `form: "card"` for a lead and two briefs.

## The compact form

`compact: true` (the `card` form) is for a card about 352px wide. The lead keeps its picture and its title: no body text and no
"Read the article" line. Every article after it is a date row: the dateline and one linked title, not a Card. The rows stay in one
column at any width, and the whole list is as tall as its articles: 358px for three at 320 to 390px wide.

The picture is 96px high, one value: `--xpui-article-grid-picture`, which a page can set on the grid. This is the compact form's one
exception to Card's floor of 176px (`--xpui-card-low`). Card keeps its floor everywhere else, and the page form uses it unchanged.

Each article is one stop for the keyboard, newest first. A row's link shows its ring round the whole row, and the whole row follows
the link. A swipe that starts on a row scrolls the page, and a tap follows the link.

## For everyone

- The list, the links and the dates are in reading order, newest first, including for screen readers.
  Articles from the same day keep the order you gave them. The links work without JavaScript.
- The grid uses its own width. It fits one column at 256px, pairs from 560px and three columns
  from 880px. It stops growing at 1200px. Grid, flex and logical edges mirror the layout in RTL.
- Card handles focus, reduced motion and forced colors. The piece follows corners, spacing, accent and speed.
  `mount(root)` mounts the cards. `destroy()` releases them all.

Gzipped, the script is 10.21 KB with shared code and 4.44 KB without it, including Card.
The grid module alone is 160 bytes with imports left external. Its stylesheet is 1.05 KB.
