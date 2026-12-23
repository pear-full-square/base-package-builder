# test/test/

The tests of `test`, the pre-release, its handler run in a process of its own.

`handler.js` runs it, so the unit lines of the runs it starts stay off the test's output.

## Tests

- **written**: its full composite run from its bundle, its report passed, its content the manifest entry's; its steps.
- **again**: current, nothing run; `--force`, written again.
- **a run not passed**: its answer message as it is, a line each named by the package, logged at error; written, not passed.
- **a dry run**: what it would do, said, nothing written.
- **its boundary**: not a package, not a root, none given, refused; a mapping refused by its assembly, thrown, nothing written.
