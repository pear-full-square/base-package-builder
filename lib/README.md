# lib/

What the tools share: a package's dispatcher, its test report, a folder copied.

## Parts

- `dispatcher.js`: a package's dispatcher and test runner, written into it (`writeDispatcher`).
- `report.js`: a package's test report, read against a bundle's content, rendered to read (`statusOf`, `reportOf`, `render`).
- `copy.js`: a folder copied as a unit (`copy`).
