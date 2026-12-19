# test/base-update/

The tests of `base-update`.

## Tests

- **differs**: the base folders written into the package where they differ, a line a file; the owned subfolders, the root and `modules/` kept.
- **a base folder the base removed**: removed from the package, its owned subfolders and the package's owned folders kept.
- **the same**: nothing written.
- **dry run**: what it would write, said, nothing written.
- **the boundary**: not a package naming a base, a base not the one named, or not given: refused, thrown, nothing written.
