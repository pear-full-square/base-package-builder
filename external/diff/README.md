# diff

The handler of `package/diff`: a package against its release bundle: the same, what differs, or not released.

## Function

- **Form**: `diff(exec, { args, flags })`.
- **File by file**: the package's files read against its release bundle's, set aside the third-party code and licences a bundle adds, its addons and the test reports.
