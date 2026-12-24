# lib/

What the tools share: mapping, include file, links, bags, report, copy, walk, closure, layers, owners, bundle and base.

## Parts

- **dispatcher.js**: generates a package's mapping from its actions' records, checks it, and copies the fixed `main.js` into it.
- **include.js**: writes a package's include file, every own `.js` file imported.
- **bags.js**: writes `test/bags.json`, every bag's name and its folders across the families (`bagsOf`, `writeBags`, its path `BAGS`).
- **links.js**: writes every page's `## Links` from the nearest pages below it, its `## See also` refreshed (`internal/see-also/`), and `modules/README.md` from the modules.
- **report.js**: reads a package's test report against a bundle's content, its status (`statusOf`).
- **copy.js**: copies a folder as a unit, links kept as links.
- **walk.js**: lists every file under a folder, its kind and size.
- **closure.js**: finds what a set of modules runs on, all the way down.
- **layers.js**: gives a root's modules, the copy filters and its platforms.
- **generic.js**: gives each named folder's owner down the base chain, and the base folders a package pushes and takes, their pages compared and written without `## See also`.
- **bundle-base.js**: checks a package's bundle and its base's repository, the boundary of the base diff and the base push.
