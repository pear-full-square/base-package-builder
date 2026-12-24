# page

What a page's Links and See also share in being written: a package's pages, a page's lines, a link's line.

## Functions

- **pagesOf(folder)**: a package's pages, those under `modules/`, hidden folders and `node_modules/` apart: relative paths, sorted.
- **isPage(path)**: whether a path is a page, a folder's `README.md`.
- **hidden(name)**: whether a folder is left out with all below it, a hidden one or `node_modules`.
- **linesOf(text)**: a page's lines, each `{ line, code }`, `code` true in a code block, its fences among them.
- **oneLinerOf(text)**: a page's one-liner, its first paragraph after the title in one line; null without one.
- **lineOf(link)**: a link's line, from `{ name, to, oneLiner }`.
- **targetOf(page, to)**: the path of the page a link on a page leads to, there or not.

## Also exported

- **PAGE**: a page's file name, `README.md`.

## A code block

- **Its fences**: opened by a line of three or more backticks or tildes, closed by a line of the same mark, at least as long, with nothing after it.
- **A fence and its text on one line** opens none.
- **Not closed**: a block to the page's end.

## Users

- **`lib/links.js`**: the menus.
- **`internal/see-also/`**, **`external/see-also/`**: the See also links.
- **`lib/generic.js`**: which of a base folder's files are pages.

## Known issues

- **Known issue**: on a page with a code block not closed, an assembly can write a new `## Links` each time, or move a `## See also` that stands before it into the block, and a base update can set the section there.
- **Known issue**: a menu's heading is read as `## Links` with one space only.
