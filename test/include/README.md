# test/include/

The tests of `include`: a package's include file written at assembly, and its bundle packed from it.

## Tests

- **written by package/assemble**: an import a line for every own `.js` file, sorted; not `example/`, `modules/node_modules/`, itself, nor `dispatcher/main.js`, its copy `main.js` imported.
- **a second run**: written the same, byte for byte.
- **packed from it**: the bundle's main `main.js`, `include.js` in it; what `main.js` imports by a computed path loading from the bundle: a handler using a third-party module's addon, a test of the package's own, a carried module's unit tests, `run.js`.
