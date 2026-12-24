# base-update

The handler of `package/base-update`: a package's base folders brought up from sources.

## Function

- **Form**: `baseUpdate(exec, { args, flags })`.
- **The folders**: the base folders, each written where it differs, the subfolders the package declares owned kept, a page's `## See also` set aside (`internal/see-also/`).

## Boundary

- **Checked once**: the package folder a package naming a `base`, the base a folder holding that repository; refused otherwise.

## Exceptions

- **None of its own**: what differs is the package's to build and test.

## Dry run

- **Nothing written**: what it would write, said.
