# module-update

The handler of `package/module-update`: a package's modules brought up from their repositories.

## Function

- **Form**: `moduleUpdate(exec, { args, flags })`.
- **Each platform module**: the package's copy against its repository as it is, one that differs replaced whole, but its `.git`.

## Boundary

- **Checked once**: the package folder a package, the modules folder holding each module it carries; refused otherwise.

## Exceptions

- **A module whose test files differ**: a file added or removed under its `test/`, stopped, the package's tests needing a task of their own first.

## Dry run

- **Nothing written**: what would change, said.
