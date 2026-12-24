# base-package-builder

The one-package tools: a package built and pre-released, its structure, its bases, its push requests and updates.

## Links

- [external](external/)
- [internal](internal/)
- [lib](lib/)
- [test](test/)

## Tools

- **package/assemble**: writes a package's `modules/` from the modules its `package.json` names, all the way down, then copies `main.js` and writes `include.js`, `handlers/mapping/mapping.json` from its actions' records, `test/bags.json`, every page's `## Links`, and refreshes every `## See also`.
- **package/create-module**: sets a module up in a package, its structure and its `LICENSE`, the package naming it; idempotent.
- **package/see-also**: has an agent read a package's how-tos and place links to them on the pages whose reader needs them, each page's `## See also`; on request, never in a build.
- **package/bundle**: writes a package as a Bare bundle into a sources folder, packed from its `include.js`, with its addons and its manifest entry.
- **package/test**: pre-releases a package: its `full` composite run from its bundle, told the package's folder and the bundle's content in its environment, `HAICC_REPORT_FOLDER` and `HAICC_REPORT_CONTENT`, the run writing the report into the package.
- **A current report**: a report naming the bundle's content and passed runs nothing, `--force` running it anyway.
- **Rebundled with its report**: the package is bundled again with its report, its content the same.
- **Its answer**: a line a package, its report `current` or `written`.
- **Its failures**: the run's answer message printed as it is, its failure lines in it, the pre-release rendering none of its own.
- **The scripts, wrappers**: `package-assemble.js`, `package-bundle.js` and `package-test.js` run the three handlers, each a program run with Bare from this folder, the root the current folder by default.
- **Their actions**: the protocols `package`'s and `bundle`'s handlers, in `external/`, `bundle/test` mapped onto `test/run-bag`, `base-package-builder-test`'s.

## Usage

- **Assemble**: `bare package-assemble.js <package folder> [--root=<folder>]`, or `package/assemble`.
- **Bundle**: `bare package-bundle.js <package folder> [--out=<folder>] [--org=<org>] [--root=<folder>] [--hosts=<platform>,...]`, or `package/bundle`.
- **Pre-release**: `bare package-test.js <package folder>... [--out=<folder>] [--force] [--root=<folder>] [--hosts=<platform>,...]`, or `package/test`.
- **Answers**: one line of JSON each, exit 0 done, 1 a test failed, 2 refused.

## Protocols and handlers

- **A protocol is a context**: a protocol is the context of one data structure, written as a path, `cpi/task`.
- **Tuned to its parent**: each segment of the path tunes its concepts to its parent context.
- **An action is one name**: the action is the last segment of `<protocol>/<action>`.
- **A folder per context**: a package describes its protocols in `protocols/`, an action's folder at its key's path, its page and its record.
- **An action page**: what goes in and what comes out, its happy path's output.
- **The handler**: a black box the package implements as it likes.
- **No action calls an action**: no handler requests another action through `<protocol>/<action>`.
- **Inside a handler**: a code path may use another handler where it makes sense.
- **An action is its happy path**: it may raise other data states, which action raises which not documented.
- **Data states**: documented with their data structure, not on the actions that raise them.
- **Descriptions in their own area**: a protocol in `protocols/`, a type in `types/`, a handler on its page in its module.
- **Attachments**: an answer's attachments are documented on its handler's page.
- **A README in every folder**: each node documented in situ, `protocols/` included.
- **Flags**: properties added on, not in the mapping, picked up where they are needed.
- **dry-run**: a global flag every action implements, doing everything but what writes or runs.
- **Log events**: dotted and camelCase, `bundle.basePush.done`.

## The dispatcher

- **Fixed, the same in every package**: a package's `main.js` is the builder's `dispatcher/main.js`, copied to its root by `package/assemble`, nothing generated in it.
- **Normal code**: `main.js` and the dispatcher's code import what they need, `dispatcher/` the builder's base folder, every package carrying its own copy by its base update.
- **Read at run time**: the mapping, `handlers/mapping/mapping.json`, and the handlers, each imported by its entry's path; from the package's folder, or from the bundle's own files when run from it.
- **The mapping trusted**: checked once, at assembly and at bundling (`checkMapping`): each entry's fields, its handler's module carried and its function exported, one refused nothing written; at run time read as it is.
- **The include file**: `include.js`, written by `package/assemble`, an `import` a line for every own `.js` file but `example/`, `modules/node_modules/`, itself and `dispatcher/main.js` (its imports resolve from the root only, its copy `main.js` imported), sorted, the same at every run.
- **Packed from it**: `package/bundle` hands `include.js` to `bare-pack` as its entry, so every file is packed with its imports resolved, and sets the bundle's main back to `main.js`; `include.js` is never run.
- **The reserved entries**: `bundle/run` and `bundle/deploy`, answered by `main.js` from what the package has.
- **The tests by the mapping**: `test/run` and `test/run-bag`, entries like any other, `bundle/test` mapped onto `test/run-bag`, their handlers `base-package-builder-test`'s, the run and its report there.
- **The `/test/<name>` forms meanwhile**: mapped onto `test/run-bag`, until every caller has moved; `runtime run` reaching the release tests by `/test/release`.
- **A unit's entry**: `/test/<record path>`, a unit's own process, the test module's `unit` called with it; the test run's own form, no caller's, so it stays.
- **A report read against a bundle**: `lib/report.js`, its `statusOf` read by the release.
- **A handler's exec**: the caller's, its `log` and `step` kept.
- **A not ok answer passed on**: a handler answering `{ ok: false }` answers the request so, exit 1.
- **Imported with `env`**: the environment set for the call, its units inheriting it.
- **Known issue**: `run()`'s `env` option has no test of its own.
- **dry-run passed on**: `--dry-run` goes to every handler.
- **A documentation package**: the same `main.js`, its mapping its bases' entries, the `test` protocol's among them, carrying the builder's module like any package.
- **Known issue**: the ownership check ("None refused") is run by no action yet, wired in when packages declare their `owns`.

## Module imports

- **One place**: `external/see-also/` alone imports `base-package-builder-test` by name, for that module's `internal/agent/`.
- **Why**: a pre-release started from a workspace runs `package-test.js` on the workspace's copy of this module, its imports by name the last release's modules; what it loads, `lib/`, `internal/` and the handlers of `package/assemble`, `package/bundle`, `package/test` and `bundle/compare`, imports no carried module by name, so a task can change both modules at once; `index.js`, which exports every handler, is not among it.

## Packages and bases

- **Build state in the package, runtime state in the bundle**: the two never overlap, so a package and its modules evolve without affecting releases, and a comparison of what is released is the package against the bundle.
- **A base**: a package names its direct base in `package.json`'s `base`, `<org>/<package>`.
- **The root**: a package owns its root's files, implicitly.
- **Named folders declared**: a package declares the named folders it owns in `package.json`'s `owns`.
- **Downward only**: a folder owned takes in its subfolders, unless a derived package declares one owned, with the subfolders within it.
- **Every folder owned**: each named folder but `modules/`, or a named ancestor, is declared by the package or by a base down its chain.
- **None refused**: a named folder with no such declaration is refused.
- **Specific changes owned**: a package must declare owned the folder it makes package-specific changes to.
- **Ownership hides**: a folder a package declares owned hides its base's folder there.
- **A hidden folder's drift**: a hidden base folder that moves on is the package's to resolve.
- **Modules apart**: `modules/` and the modules a package carries follow their own route, not ownership.

## Structural components

- **A component**: a part of a package's structure the builder recognises: `handlers/`, `protocols/`, `test/` and `test-reports/`.
- **Added as implemented**: AVRO, types and git layers become components as they are implemented.
- **The builder's folder**: a component's folder is the builder's, holding its documentation.
- **The package's subfolder**: a package's content sits in a subfolder it declares owned: `protocols/<protocol>/`, `test/<family>/`, `test-reports/<name>/`; its how-tos the same, `howto/<package>/`.
- **Generated output**: the include file, `modules/`'s page and `third-party.json`, the mapping, `handlers/mapping/mapping.json`, the bags' index, `test/bags.json`, the test reports, and every page's `## Links`.
- **Written on request**: every page's `## See also`, by `package/see-also`.
- **Copied, not generated**: `main.js`, the builder's `dispatcher/main.js`, the same in every package.
- **Overwritten by the build**: an edit to generated output is overwritten at the next build, which comes before test and release.
- **Links generated**: a page's `## Links` is written by `package/assemble`, over the package's full structure, every page but those under `modules/`.
- **A line a page below**: `- [<name>](<path>/): <one-liner>`, for each nearest page below, a folder without a page passed over: `<path>` from the page's folder, `<name>` its last segment, its one-liner its first paragraph; a page with none, `- [<name>](<path>/)`.
- **Their order kept**: the lines in the order the page has them, a new page's added after them in path order, a gone page's dropped, so a second run writes the same.
- **No page below, no menu**: a page with no page below has no `## Links`.
- **A link passing over a page**: against README rule 6, the pages test failing on it; assembly keeps one that is there, after the generated lines, the packages holding one not active.
- **The exceptions**: a folder with no page in it nor below it, as `mrepo/`'s layers, gives no line; `modules/README.md` is written with the modules, a line a module.
- **A derived package's**: its base folders' pages carry its own menus, written by its own build.
- **See also the system's**: a page's `## See also` (README rule 11) is owned by the system, not by the page's package: `package/see-also` decides its links, whoever owns the page or the how-to.
- **See also refreshed**: assembly writes each link's name and one-liner again from its how-to's page, and drops a link to a page that is gone, the section with its last link; it adds none, so a build is the same without an agent.
- **See also apart from the bases**: `package/base-update`, `bundle/base-diff` and `bundle/base-push` read a base folder's pages without the section: each package keeps its own, a page new to it arriving with none.
- **The rest by hand**: the rest of a page is written by hand.
- **Pushed as it is**: generated output goes down with its folder as it is, the base's build writing it again.
- **Its content the package's**: generated output holds the package's own content, written again by each package's build.
- **Created and managed by the builder**: each component's structure is created and managed by the builder's actions.

## Push and update

- **A push request**: a change taken from a release, written into a copy of the target repository, committed and pushed to its `main`.
- **What is pushed**: the base folders the release carries, `bundle/`'s concept.
- **The cascade**: a base with a base of its own repeats the push on it from its own release, recursively.
- **In doubt, a conflict**: where a folder declared owned hides a base's folder and a merge may be in play, a conflict is raised with a merge task, not by the push.
- **A merge**: where a push request cannot go, the base takes the change from the derived package in a merge task of its own.
- **The update**: a package takes the base folders from the base's repository in sources, before test.
- **A module update**: a package takes each module it carries from the module's repository in sources, before test.
- **Module push requests**: a carried module's change goes by push request to its own repository, code allowed in every module a package carries.
- **One completion**: the module push and the base push complete together.
- **Out of order**: a package that is not fully updated.

## Tests

- **Run**: `brittle-bare test/*/*.test.js`, Bare installed, on stand-in roots made by `test/stand-in.js`.
