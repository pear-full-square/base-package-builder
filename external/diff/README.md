# diff

The handler of `bundle/diff`: a package's build against its release: the same, what differs, new, or not built.

## Function

- **Form**: `diff(exec, { args, flags })`.
- **The same content**: the manifest entries' `content` equal, the bundles compared file by file otherwise.
