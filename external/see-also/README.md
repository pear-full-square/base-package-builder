# see-also

The handler of `package/see-also`: a package's how-tos read by an agent, its links to them written.

## Function

- **Form**: `seeAlso(exec, { args, flags })`.
- **What the agent gets**: every how-to of the package and every page a link may go on, each with its path, any `## See also` left out, so a second run judges cold.
- **Its agent**: `base-package-builder-test`'s `internal/agent/`, `claude` found and asked.
- **A how-to**: as `howto/README.md`, Structure, says; that page and a package's folder there pages like any other.
- **What it answers**: a line a link, the page and the how-to; none, said so.
- **The links' order**: a page's kept links in the order they have, new ones after, by path; the same links in another order no change.
- **The code writes**: each page and how-to named checked to be there, then the sections written (`internal/see-also/`); the agent writes no file.
- **Each page read again when written**: only its section set, so an edit made while the agent was asked stays; a page gone since, left out.

## Instruction

Read every how-to of the package. Place a See also link on a page only where you are highly confident that its reader needs that how-to. Link one how-to to another only where the second is needed to carry out the first. The package's own `README.md` counts as a page. No link is a good answer.

## Its review

- **The links judged by the same words**: the test `see-also-rules` quotes the instruction in its record; changed here, changed there.

## Boundary

- **Checked once**: the package folder a package; `claude` on the `PATH`; refused otherwise.
- **The agent's answer**: a page or a how-to that is not there, a page under `modules/`, or an answer that is no list of links: refused, named, nothing written.
- **A code block not closed**: a link to place on such a page refused, the page named, nothing written, as the section would stand in the block.
- **No answer**: the agent failing, refused with its last words, nothing written.

## Dry run

- **Nothing written**: the agent asked as in a run, the links it would add and remove said.

## Known issues

- **Known issue**: no model is named to `claude -p`, so a change of its default can change the links.
