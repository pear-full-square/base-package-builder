# test/page/

The tests of `page`: a package's pages, a page's lines and one-liner, a link's line.

## Tests

- **a code block**: its fences of backticks or tildes, closed by the same mark, at least as long, alone; a shorter or another mark in it, no close; a fence and its text on one line, none; not closed, to the page's end.
- **a page with CRLF line ends**: its code blocks and its one-liner read as another's.
- **a one-liner**: the first paragraph after the title, in one line, ended by a code block; a heading, a code block or nothing there, null.
- **a package's pages**: sorted, those under `modules/`, hidden folders and `node_modules/` apart.
- **a link**: its line, with and without a one-liner; the page it leads to.
