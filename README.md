# base-package-builder

The one-package tools: a package assembled, bundled, brought to its template and pre-released.

A package's `modules/` assembled from a root's modules, its dispatcher
written, its bundle written into a sources folder with its manifest
entry, its generic tests copied from its organisation's template and
pinned, and its pre-release: its `full` set run from its bundle and the
report that proves it written into the package; its actions, the
protocol `bundle`'s handlers (`external/`: `compare`, `diff`,
`validate`). Each tool a function and a program, run with Bare from this folder, or through
`haiccing/base-package-builder`'s `run.js`; the root given, the
current folder by default.

## Links

- [external](external/)
- [lib](lib/)
- [test](test/)

## package-assemble.js

A package's `modules/` written from the modules its `package.json` names
(`modules`), all the way down (`base-engineering-platform`'s `closure`),
taken from the root: our modules, each its repository as is, the
third-party code they use and the root's aliases they import, links to
ours by name, `third-party.json`, a `README.md` linking each of ours;
then its dispatcher. The handler records checked first: one refused,
nothing replaced. What was there is replaced.

```sh
bare package-assemble.js <package folder> [--root=<folder>]
```

One line of JSON, `{ ours, third, unresolved }`. Exported: `assemble({
args, print, printError })`, the program, its exit code its answer (0,
or 2: no package folder given, a handler record refused, a line on
stderr).

## package-bundle.js

A package written as a Bare bundle into a sources folder,
`<out>/<org>/<package>.bundle`, its native addons offloaded into
`<out>/addons/`, resolved for each host, its entry in
`<out>/<org>/manifest.json`: its file, id, hashes, size, main, entry
points, addons, the root's commit, the Bare it was made on, and its
content, a hash of everything in it but its test reports. Of each
third-party module the pack reached, the licence files at its top
(`isLicence`), from the assembled copy; an omitted stub none.

```sh
bare package-bundle.js <package folder> [--out=<folder>] [--org=haiccing] [--root=<folder>] [--hosts=<platform>,...]
```

The root's `sources/` by default; every platform of the release
(`PLATFORMS`) by default. One line of JSON, the manifest entry, its
addons counted. Exported: `bundlePackage({ folder, out, org, root, hosts
})`, the entry; `contentOf(bundle, addons)`; `isReport(path)`;
`isLicence(name)`; `thirdPartyOf(key)`, a bundle file's third-party
module (a nested `node_modules/` its own); `bundle({ args, print,
printError })`, the program (0, or 2: no package folder, a handler
record refused).

## package-test.js

A package's pre-release, each package given: assembled and bundled in
this process; its report current (it names the bundle's content and
passed), nothing run; else its `full` set run from its bundle with the
Bare running (`SOURCES` the sources folder), `test-reports/full.json`
and `full.md` written, and the package bundled again with them, its
content the same.

```sh
bare package-test.js <package folder>... [--out=<folder>] [--force] [--root=<folder>] [--hosts=<platform>,...]
```

One line a package, `{ package, report, ok, content }`, `report`
`current` or `written`; a failing unit said on stderr. Exported:
`preRelease({ args, print, printError })`, the program (0 every one
passed, 1 one did not, 2 no package folder given or a handler record
refused). Its set run as `bundle/test/full`, `HAICC_BUILD` set, its
report the answer's attachment; a refusal's reason on stderr.

## generic-tests.js

Packages brought to their organisation's template (`<org>/<package>`,
fully qualified): from the template's repository, its clone kept in the
clones' folder, cloned when not there, brought up to its `main`, its
`HEAD` the pin: the generic tests' folders written over the package's
`test/`, `test-reports/README.md`, and `package.json`'s `template` in
its place.

```sh
bare generic-tests.js <org>/<package>... [--root=<folder>] [--packages=<folder>]
```

The clones' folder: `--packages`, else `PACKAGES` in the environment,
else the root's parent. One line of JSON a package, `{ package, template,
commit }`; refused on stderr, exit 2: not fully qualified, no package
there, no organisation, the template itself, its clone with changes of
its own. Exported: `genericTests({ args, print, printError })`.

## dispatcher.js

`lib/dispatcher.js`: a package's dispatcher, `main.js`, and its test
runner, `test/run.js`, written into the package from its handler
mapping and what it has (`writeDispatcher(folder)`); the specification:
`base-docs-package`, "Handler mapping".

- **The records checked when written** (`checkRecords(folder,
  moduleOf)`, `refusedLine`): each file's fields, its path against its
  protocol and action, the reserved names, the handler's module carried
  and its function exported by its own name (`bare-module-lexer`, read
  synchronously; a re-export not counted); one refused, nothing
  written.
- **The generated records**: the reserved ones from what the package
  has, its `run.js`, its units and sets; the in-situ rule through the
  sets a set names (`namesOf`).
- **`main.js`**: the records and their handlers, each loaded lazily by
  a literal path; `HAICC_BUILD` read at each run; a test record each
  unit its own process, by its `/test/...` form; `/run` and
  `bundle/run` taken off before `run.js` runs.
- **A documentation package's** `main.js`: a stub with no modules.

## report.js

`lib/report.js`: a package's test report, `test-reports/full.json`
(`REPORT`), and the same to read, `full.md` (`READABLE`, `render`); a
report against a bundle's content (`statusOf`: `current`, `failed`,
`stale`, `none`), read (`reportOf`); a failure in a line
(`failureLine`).

## copy.js

`lib/copy.js`: a folder copied as a unit, links kept as links, the exec
bit kept (`copy(from, to, { skip })`).

## Builder and package

Every file of a package the builder's or the package's own; the
template's copies and its pin the overlap, meanwhile.

- **The builder's, written, never edited**: `main.js` (its generated
  records in it), `test/run.js`, `test-reports/`' reports, `modules/`
  assembled, `modules/README.md`, `third-party.json`.
- **The package's own, read only as input**: `package.json`, its pages,
  its entries (`run.js`, `deploy.js`, `protocol.js`), `handlers/`, its
  tests.
- **The overlap, meanwhile**: the template's copies (the generic tests'
  folders, `test-reports/README.md`) and `package.json`'s `template`,
  written by `generic-tests.js` into what the package then holds.

## Tests

- `brittle-bare test/*.test.js` (Bare installed): on stand-in roots made by the tests (`test/stand-in.js`), the running platform the host; each test by its name in [test/](test/).
