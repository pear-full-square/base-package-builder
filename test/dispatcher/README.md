# test/dispatcher/

The tests of `dispatcher`.

## Tests

- **the stand-in assembled**: its own modules, its dispatcher.
- **its path**: the mapping read from `handlers/mapping/mapping.json`, `main.js` the one file written.
- **deploy.js answering 0**: exit 0, its lines passed through, the folder made absolute, from the package's folder.
- **deploy.js answering 1, or anything else but 0**: exit 1.
- **deploy.js throwing, or with no deploy export**: its message the last line on standard error, exit 1.
- **no deploy.js**: /deploy reserved, the line on standard error, exit 1, never handed to /run, --dry-run too.
- **no folder given**: the usage on standard error, exit 1; --dry-run with deploy.js, as before.
- **the mapping**: the entries of `mapping.json` and the generated ones, each its `build` and `runtime`; bundle/ a dry run, the / forms after; not a dry run, refused.
- **in situ**: no entry for a unit whose name ends -in-situ, nor for a set that names one, through the sets it names too; their / forms run.
- **checked when written**: a malformed entry refused, named, nothing written.
- **a malformed entry refused by bundling and assembly alike**: a line on standard error naming it, exit 2, nothing written.
- **HAICC_BUILD set**: an entry whose build flag is false refused, named, exit 2; without it, run; a / form unchecked.
- **no such entry**: refused, exit 2, its protocol the mapping's; one line, nothing on standard error.
- **the fallback, as before the handler mapping**: anything else, none among it, /run, every argument run.js's; an entry's form with no entry refused; bundle/run and /run given no target.
- **a handler**: called with its form, flags and args; the command line's exec, its entries on standard error.
- **the command line's exec**: kept to --log, info by default, a step its time, a step that throws logged, an unknown level refused, the levels named; another member refused, named.
- **the one output structure**: a message and its attachments; a throw not ok, exit 1, its message the error's; a dry run the entry.
- **a test entry**: its units each its own process, their lines on standard error, its report attached, its names in the form called.
- **its test run the one writer, from the package**: a failing set writes `test-reports/<set>/<set>.json` and `<set>.md`, without content, `<set>.md` render of `<set>.json`; the units nothing.
- **its set's report cleared first**: `test-reports/<set>/` removed before the run.
- **a passing set from the package**: nothing written, its report there before removed.
- **every failure reported**: a thrown error, a unit where no test ran, a refused set.
- **a single unit alone**: `bundle/test <unit>` writes `test-reports/<unit>/`; `/test/<name>`, a unit's own path, nothing.
- **from the bundle**: told `HAICC_REPORT_FOLDER` and `HAICC_REPORT_CONTENT`, a report always, with that content, its set's report cleared first; not told, nothing written, its report in its answer.
- **bundle/deploy**: the structure last, its steps on standard error; refused without deploy.js or a folder.
- **imported**: run() returns the structure, never throws for an entry, a test that cannot run its units neither, a target neither an entry nor a / form refused, an unknown / form thrown as before; no handler loaded until called; the caller's exec, its log and step kept.
- **dry-run**: --dry-run passed on to every handler with the flags.
- **a documentation package**: no entries; bundle/ a dry run answers none, any other bundle/... refused, imported and on the command line; on the command line anything else nothing, as before.
- **bundled**: bare <bundle> /deploy <folder>, from the bundle.
- **the split layout**: the generic tests in test/generic/, its own in test/specific/ named in no set, each by its name; validate and full taking its own, one in situ validate-in-situ.
