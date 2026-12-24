# test/links/

The tests of `links`: every page's `## Links` written by `package/assemble`, from the nearest pages below it.

## Tests

- **a page with no menu**: a line a nearest page below, a folder without a page passed over, in path order, the first section; a heading in a code block not one.
- **a derived package's base folder page, its own menu**: its order kept, a new page after, a gone one dropped, a page with no one-liner its name, a link passing over a page kept after.
- **no page below, no menu**: its menu gone; a page with no folder below as it was.
- **the exceptions**: `mrepo/`'s layer with no page in it nor below it, no line; pages under `modules/` as they are; `modules/README.md` a line a module.
- **example/ alike**: its pages' menus written like the rest.
- **a page with CRLF line ends**: its menu written with them, before its first heading, not in its code block; one that holds its menu the same, byte for byte.
- **a second run**: written the same, byte for byte.
