# base-push

The handler of `bundle/base-push`: a package's changes written into its direct base's copy.

## Function

- **Form**: `basePush(exec, { args, flags })`.
- **The folders**: the base folders, written into the direct base's copy, the subfolders the package declares owned kept on both sides, a page's `## See also` the base's (`internal/see-also/`).
- **What the release carries**: a base folder the package's release does not carry is left as it is in the base's copy.
- **Straight only**: it writes the bundle's folders as they are, See also apart, never merges.

## Boundary

- **Checked once**: the bundle a bundle, the base a folder holding the repository the bundle's `base` names; refused otherwise.

## Exceptions

- **None of its own**: it decides no conflict and no merge.

## Dry run

- **Nothing written**: what it would write, said.
