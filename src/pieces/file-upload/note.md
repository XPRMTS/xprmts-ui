# File upload

Drop files or use the native `input type="file"`. The first file takes the space freed by the shrinking drop area. Each additional file adds one row.

The file input stays in sync with the list for native form submission. Reset clears both. When you return with Back, the list reflects the files the browser restored. With scripting disabled, `@media (scripting: none)` exposes the native input.

## The picture develops

Each file is one line: its picture, its name, one place for what there is to say, and a cross. The picture stands in eight upright strips
with open cuts between them, pale at first. As the bytes go each strip gets its color from the top down, and when the last byte is in the
cuts close: that is the thumbnail. There is no bar and no light, because the picture is the progress. A file that got lost stays cut where
it stopped. One value drives picture and words, so "56%" and "Stopped at 56%" never run ahead.

- **A picture** fills its place; what falls outside is not shown, and it is never stretched. It is read and made small in a worker, one
  after another, so a photo of 48 megapixels does not hold up the page. Where a page's rules allow no worker it is read on the page.
- **Anything else,** and a picture that can't be read, is its ending in type on a block (`PDF`), and develops in the same way.
- **The cuts** are 3px, rounded to whole pixels of the screen, and the surface moves by the part of a pixel that a page has put it beside one.

## What it does with a file

It sends nothing by itself. The page gives it one function, `upload.send(async (file, { progress, signal }) => { ... })`: it sends the
file and calls `progress(share)` with how much has really gone, 0 to 1. A file whose function throws shows the error's message (or "Not sent" where it has none) and "Try
again". The cross takes a file out, also while it is being sent: `signal` is aborted.

**Too large, or a kind it does not take:** it gets a line that says so and is none of the page's files. With one file at a time (`multiple` off) and a file already there, the refusal is said in the place of the drop words instead, with the file's name (shortened in its middle to 12 letters, ending kept), so the piece never gets a second line. That place is an alert, so it is said once. It takes a second line where the width needs it, inside the narrow line of the drop area. The next file that comes puts that
line away. At most three stand there. More files than `maxFiles` are left out, and the drop area says how many.

## By keyboard

| Key | What it does |
| --- | --- |
| Tab | To the drop area, then to the buttons of each line |
| Enter, Space on the drop area | Opens the browser's file window |
| Enter, Space on a button | Tries again or takes the file out. The focus goes to the next line, or back to the drop area |

A screen reader hears a file once when it begins and once when it has arrived, got lost or was refused, never every percent. What one
`add` has to say (a refusal, the start of each file) is one sentence, so none of it is overwritten. The refusal sentence describes the field
only while it is shown. With less
movement lines and pictures are at their place at once.

## What it tells the page

`xpui-file-upload-change` on the root, with `detail.files`: the id (`xpui-f1`, never a name a file would have), name, size and state (`ready`, `sending`, `done`, `failed`, `stopped`) of
every file. One action (a reset, `clear()`, a cross) is one event. `mount(root)` gives `send(fn)`, `add(files)`, `files()`, `retry(x)`,
`stop(x)`, `remove(x)` and `clear()`. `x` is the `id` from `files()`, the `File` itself, or a name: a name works only where one line can be
meant (`remove("image.png")` does nothing when two lines have that name; `stop` and `retry` look only at lines that can be stopped or tried
again). The three return `true` if they did something. A name on two lines gets its place in the buttons' labels: "Remove: image.png (2 of 2)".
`stop` has no button: it leaves the line there, with "Try again".

`destroy()` takes the lines out, puts the copy of a line, the field's description and the root's own properties back, and keeps the files in the
field. Mounted again, the list shows what the field holds, as files that wait (`ready`): a page that sends them gives `send(fn)` again.

## Options

`maxMb`, `maxFiles`, `multiple` and the words: `tooBig`, `wrongType`, `tooMany`, `more`, `sending`, `sent`, `failed`, `removed`, `stopped`, `nth`.
`accept` is the field's own attribute.

## What it does not do

It does not cut a file into parts or resume one that was stopped: "Try again" sends it from the start.
