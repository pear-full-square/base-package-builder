# module-push

The handler of `bundle/module-push`: a package's changed modules written into their repositories' copies.

## Function

- **Form**: `modulePush(exec, { args, flags })`.
- **Each module**: the bundle's copy against its repository's copy as it is, what is not the repository's left out; a changed one written over it, a file it no longer holds deleted.

## Boundary

- **Checked once**: the bundle a bundle, the modules folder holding a copy of each platform module it carries; refused otherwise.

## Exceptions

- **None of its own**: whether a repository moved on since the package took it is the caller's check.

## Dry run

- **Nothing written**: what it would write, said.
