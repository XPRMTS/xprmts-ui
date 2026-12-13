# Picture frame

A picture in a place of a fixed shape, with a mat of the same width on all sides and a caption on the same surface. Its room is
there before it loads, so nothing moves. While it loads the place is plain and quiet; if it fails, words say so.

- All of the picture is always seen, never cut, stretched or rounded. One of another shape stands in the middle of its place.
- `alt` says what is to be seen. `show(src)` on the handle changes the picture, or tries again without `src`.
- For pictures far down a page add `loading="lazy"` to the `img`.
- Less movement: it is there at once. Without JavaScript too, and a failed one shows its `alt`.
- Follows corners and spacing.
