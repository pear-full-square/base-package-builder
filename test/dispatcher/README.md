# test/dispatcher/

The tests of `dispatcher`: a package's mapping checked and its `main.js` copied at assembly, its mapping owned.

What `main.js` does at run time is the builder's test, `dispatcher-units`' `dispatch`.

## Tests

- **the stand-in assembled**: its `main.js` its `dispatcher/main.js`, copied byte for byte, the same again, nothing of the package in it.
- **the mapping**: its entries read from `handlers/mapping/mapping.json`, each its fields; `handlers/mapping.json`, the old place, not read; no file, no entries.
- **checked**: a malformed entry refused, named; a re-export by its own name counted; `bundle/test` not reserved.
- **a malformed entry refused by bundling and assembly alike**: a line on standard error naming it, exit 2, nothing written.
