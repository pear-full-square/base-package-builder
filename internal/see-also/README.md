# see-also

A page's `## See also` read, written, refreshed and set aside.

## Functions

- **readSeeAlso(text)**: the section's links, each `{ name, to, oneLiner }`, `to` the path as written, `oneLiner` null where the line has none; none, an empty list.
- **withSeeAlso(text, links)**: the page's text with the section holding these links, its last section; with none, the page without it.
- **withoutSeeAlso(text)**: the page's text without the section, for a comparison with a base.
- **refreshSeeAlso(folder)**: every page of a package's folder, those under `modules/` apart: each link's name and one-liner written again from its page, a link to a page gone dropped; the pages written, relative paths.

## Rules

- **Its form**: the builder's `README.md`, READMEs, rule 11.
- **The same at a second run**, byte for byte.
- **Its line ends**: those of the page's first line, a menu's the same (`lib/links.js`).
- **A heading in a code block** (`internal/page/`) is not the section.
- **The rest of the page kept** as it is, but its end: one newline where a section is written or taken away.
- **In a comparison with a base**, blank lines at a page's end make no difference.
- **Read twice, on purpose**: `base-package-builder-test`'s `internal/pages/` reads the section to check it, apart from what writes it ("Module imports", this module's `README.md`).
