# test/diff/

The tests of `diff`: a package's folder against its release bundle, no build.

## Tests

- **the same**: the package is its release, what a bundle adds (its third-party code and licences) and the test reports aside.
- **differs**: each file added, removed, changed, a fact a line.
- **not released**: no entry in its organisation's manifest, or no manifest.
- **the boundary**: not a package, refused; the package or the release not given, the usage thrown.
