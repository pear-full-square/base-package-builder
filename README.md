# base-package-builder

The one-package tools: a package assembled, bundled and pre-released.

A package's `modules/` assembled, its dispatcher written, its bundle
written into a sources folder with its manifest entry, its pre-release:
its `full` set run from its bundle, the report written into the
package; the generic layer, a package's base layer, a package's folder
diffed against the builder package's over it; its actions, the protocol
`bundle`'s handlers (`external/`). Each tool a function
and a program, run with Bare from this folder, or through
`haiccing/base-package-builder`'s `run.js`; the root given, the current
folder by default.

## Links

- [external](external/)
- [lib](lib/)
- [test](test/)

## package-assemble.js

A package's `modules/` written from the modules its `package.json` names
(`modules`), all the way down (`closure`), taken from the root: the
modules, each its repository as is, the third-party code they use, for
the root's platforms (`platformsOf`), and the root's aliases they
import, links to the modules by name, `third-party.json`, a `README.md`
linking each module; then its dispatcher. `third-party.json`: the
platforms, the omitted, and each third-party module its `name`,
`license` (its installed copy's) and `resolved`, where from: a carried
module's declared `github:<org>/<repo>` (its commit not recorded), an
alias's real package by name (the installed copy's, where it differs),
or `npm`; no version, commit or integrity, no lockfile read. The
handler records checked first: one refused, nothing replaced. What was there is replaced.

```sh
bare package-assemble.js <package folder> [--root=<folder>]
```

One line of JSON, `{ modules, thirdParty, unresolved }`. Exported: `assemble({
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
bare package-bundle.js <package folder> [--out=<folder>] [--org=<org>] [--root=<folder>] [--hosts=<platform>,...]
```

The root's `sources/` by default; the organisation its folder's, the
folder the package's folder is in, by default; the root's platforms
(`platformsOf`) by default. One line of JSON, the manifest entry, its
addons counted. Exported: `bundlePackage({ folder, out, org, root, hosts
})`, the entry; `contentOf(bundle, addons)`; `isReport(path)`;
`isLicence(name)`; `thirdPartyOf(key)`, a bundle file's third-party
module (a nested `node_modules/` its own); `orgOf(folder)`, a package's
organisation, its folder's, `package-test.js`'s too; `bundle({ args, print,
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

## dispatcher.js

`lib/dispatcher.js`: a package's dispatcher, `main.js`, and its test
runner, `test/run.js`, written into the package from its handler
mapping and what it has (`writeDispatcher(folder)`); the specification:
`base-docs-package`, "Handler mapping".

- **The records checked when written** (`checkRecords(folder,
  moduleOf)`, `refusedLine`): each file's fields, `dryRun` a boolean
  where stated, its path against its protocol and action, the reserved
  names, the handler's module carried
  and its function exported by its own name (`bare-module-lexer`, read
  synchronously; a re-export not counted); one refused, nothing
  written.
- **The generated records**: the reserved ones from what the package
  has, its `run.js`, its units and sets; the in-situ rule through the
  sets a set names (`namesOf`).
- **Its tests, both layouts**: split, the generic ones in
  `test/generic/` and its own in `test/specific/`; mixed, each in
  `test/`; a unit each by its name, `/test/<name>`, its record
  `bundle/test/<name>`. Split, its own named in no set, found: each
  first in `validate` and `full`, one named `<name>-in-situ` in
  `validate-in-situ`.
- **`main.js`**: the records and their handlers, each loaded lazily by
  a literal path; `HAICC_BUILD` read at each run; a test record each
  unit its own process, by its `/test/...` form; `/run` and
  `bundle/run` taken off before `run.js` runs.
- **A handler's exec**: the one given, the caller's or the command
  line's, wrapped (`withRun`), its `log` and `step` kept, `run(words)`
  added: the bundle's own dispatch of a record, its words as on the
  command line (a `/` form, a line, `--log` thrown: the level the outer
  exec's); a request inside it through `nested`, its entries under the
  outer target, the nested target inside the event, no `answered` entry
  (the boundary's, the outer request's).
- **A record declaring `dryRun`**: `--dry-run`, or `run()`'s `dryRun`,
  passed on to its handler, `dryRun` in its form; any other record's
  dry run the record said, as before; the outer request's dry run
  carried into each request its handler makes, the dispatcher's
  guarantee.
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

## walk.js

`lib/walk.js`: every file under a folder, sorted, each its kind, a link
its target, a file its exec bit and size (`walk(root, { skip })`): what
a copy and `validate` go by.

## closure.js

`lib/closure.js`: what a set of modules runs on, all the way down
(`closure({ modules, third, start, also, omit })` -> `{ modules,
thirdParty, missing }`): the modules they use, by name or by a relative
path, and the third-party code they and those use, resolved as Node
does; what is neither a module nor there reported, not guessed. `KINDS`:
the kinds of dependency a `package.json` declares.

## layers.js

`lib/layers.js`: the two layers a package carries (`base-docs-package`,
"Modules"), as a root gives them:

- **`modulesOf(root)`**: its modules, its `package.json`'s workspaces,
  by the name they are imported by.
- **`modulesIn(modulesDir)`**: the modules in a package's `modules/`,
  by name.
- **`skipModule`**: what of a module is not copied: its git store, an
  installed `node_modules/`, a `record/` and a `log` at its top, what a
  run leaves.
- **`skipThirdParty(platforms)`**: what of third-party code is not: its
  tests, `.bin`, the prebuilds of other platforms.
- **`platformsOf(root)`**: the platforms a package is built for, its
  `package.json`'s `assemble.platforms`, given by the task layer.

## generic.js

`lib/generic.js`: the generic layer, its paths (`LAYER`, `onGeneric`),
its generic tests (`GENERIC`) and modules (`MODULES`); the files a
folder holds on it (`genericOf`); a package's folder diffed against the
builder package's over it (`disjoint(folder, builder)`): a generic path
differing, not there or not the builder's byte for byte; a file of its
own on a generic path; a generic file, the modules aside, naming its
specific layer (`ownOf`: its own tests, its name) in a path form
(`specific/<name>/`, `<org>/<name>`), never a word of the text. Run
directly, on an existing package; asked in no test set.

## Builder and package

A package is a clone of the builder package, two layers, disjoint: the
generic layer, the builder's, kept as the builder package has it, and
the package's specific layer; no path written by both, so the generic
layer is brought up to date by a diff without touching the specific
layer; checked by `disjoint`.

- **The generic layer, cloned, never edited** (`lib/generic.js`):
  `LICENSE`; `test/README.md`, `test/run.js` (the dispatcher writes it,
  the same in every package), the sets `validate.json`,
  `validate-in-situ.json`, `full.json`, naming the generic tests only;
  the generic tests, `test/generic/`; `test-reports/README.md`; the
  carried modules, `base-package-builder`, `mrepo-base-info`,
  `pkgm-base-check`.
- **The builder's generated output, written, never edited**: `main.js`
  (its generated records in it), `test-reports/`' reports, `modules/`
  assembled, `modules/README.md`, `third-party.json`.
- **The specific layer, the package's own, read only as input**:
  `package.json`, its pages, its entries (`run.js`, `deploy.js`,
  `protocol.js`), `handlers/`, its own tests in `test/specific/` with
  their README.
- **Overlaps left, later**: inside its own files, `package.json`'s
  `modules` naming the generic layer's modules and its boilerplate keys,
  its README's menu naming the generic layer's folders; the generated
  output fed by both, `main.js`, `modules/`, `test-reports/`; a package
  taking only the generic tests it needs; the tests invoked through a
  local bundle protocol, its actions listed, filtered, executed.

## Tests

- `brittle-bare test/*.test.js` (Bare installed): on stand-in roots made by the tests (`test/stand-in.js`), the running platform the host; each test by its name in [test/](test/).
