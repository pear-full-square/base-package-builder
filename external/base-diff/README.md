# base-diff

The handler of `bundle/base-diff`: a package's bundle against its base's repository.

## Function

- **Form**: `baseDiff(exec, { args, flags })`.
- **The folders**: the base folders, the package's own `owns` read from the bundle's `package.json`, a page's `## See also` set aside (`internal/see-also/`).
- **What the release carries**: a base folder the package's release does not carry is not compared.

## Boundary

- **Checked once**: the bundle a bundle, the base a folder holding the repository the bundle's `base` names; refused otherwise.

## Exceptions

- **None of its own**: it writes nothing.
- **In doubt, not its own**: whether a hidden folder that differs is a merge is not decided here.

## Dry run

- **The same run**: it writes nothing, a dry run the same.
