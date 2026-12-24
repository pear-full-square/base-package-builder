# test/see-also/

The tests of `see-also`: the action, the section it writes, and the module's code loading apart from it.

## Tests

- **written**: the agent asked once, the links it answers written, each page's section its last, a line a link added.
- **removed**: a link it no longer places gone, said, the section with its last link; the kept in their order, new ones after, by path.
- **what the agent is asked**: the instruction word for word, every how-to and every page with its path, no `## See also`, none under `modules/`, on its standard input whatever its length.
- **no link**: `NONE`, every section removed; the same links in another order, nothing written.
- **its answer refused**: a page or a how-to not there, a page under `modules/`, a page linked to itself, a name every object has, no list of links, a page ending in a code block not closed; the agent failing, its last words; nothing written.
- **an edit while the agent is asked**: kept, only the section set; a page or a how-to gone since left out, its links not written.
- **the boundary**: no `claude` on the `PATH`, not a package, not given: refused, nothing written.
- **a dry run**: the agent asked, what it would add and remove said, nothing written.
- **the section read and written**: its links, a heading in a code block not one, more spaces in its heading read, a section not the last written last, the page without it as it was.
- **an assembly refreshes it**: a link's name and one-liner written again, a link to a page gone dropped, none added; a second assembly the same, byte for byte.
- **a code block's section left**: in a block of tildes, in a longer fence holding a shorter one, after a fence and its text on one line; through the functions and through two assemblies, byte for byte.
- **a page with CRLF line ends**: its code block's section left, its own read, written with its line ends, taken away; through the functions and through two assemblies, byte for byte.
- **a page with many blank lines at its end**: CRLF or not, one line end left, quickly.
- **a base update leaves it**: the package's own kept, neither compared nor taken over, a page new from the base without one.
- **a comparison with a base ignores it**: `bundle/base-diff` the same; `bundle/base-push` the base's kept, a page new to it without one.
- **package-test.js over a released test module**: it loads where the test module has no `internal/agent/`; `external/see-also/` does not.
