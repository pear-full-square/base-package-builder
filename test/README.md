# test/

The tests of base-package-builder, a section per file, each test by its name.

## `assemble.test.js`

- a module copied as is: its state, LICENSE, a page and a dotfile; not its git store, node_modules, record, log

## `dispatcher.test.js`

- the stand-in assembled: its own modules, its dispatcher
- deploy.js answering 0: exit 0, its lines passed through, the folder made absolute, from the package's folder
- deploy.js answering 1, or anything else but 0: exit 1
- deploy.js throwing, or with no deploy export: its message the last line on standard error, exit 1
- no deploy.js: /deploy reserved, the line on standard error, exit 1, never handed to /run, --dry-run too
- no folder given: the usage on standard error, exit 1; --dry-run with deploy.js, as before
- bundled: bare <bundle> /deploy <folder>, from the bundle

## `generic-tests.test.js`

- a package brought to its template: the generic tests written over, the reports README, the pin before scripts
- the template brought up to its main: the pin moved
- refused, exit 2, said on standard error: not fully qualified, no package, no organisation, the template itself, its clone changed

## `summary.test.js`

- summary: each failure a record, its test and its failed asserts with their actual and expected
- summary: a test that died keeps its failed asserts; a passing test carries none on; a failed test with none of its own
