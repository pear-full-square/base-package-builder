# base-package-builder

The one-package tools: a package assembled, bundled and pre-released.

## Links

- [external](external/)
- [lib](lib/)
- [test](test/)

## Tools

- **package-assemble.js**: writes a package's `modules/` from the modules its `package.json` names, all the way down, then its dispatcher.
- **package-bundle.js**: writes a package as a Bare bundle into a sources folder, with its addons and its manifest entry.
- **package-test.js**: pre-releases a package: its `full` set run from its bundle, its report written into the package.
- **A current report**: a report naming the bundle's content and passed runs nothing, `--force` running it anyway.
- **Rebundled with its report**: the package is bundled again with its report, its content the same.
- **Its answer**: a line a package, its report `current` or `written`.
- **Run**: each tool is a function and a program, run with Bare from this folder, the root the current folder by default.
- **Their actions**: the protocol `bundle`'s handlers, in `external/`.

## Usage

- **Assemble**: `bare package-assemble.js <package folder> [--root=<folder>]`.
- **Bundle**: `bare package-bundle.js <package folder> [--out=<folder>] [--org=<org>] [--root=<folder>] [--hosts=<platform>,...]`.
- **Pre-release**: `bare package-test.js <package folder>... [--out=<folder>] [--force] [--root=<folder>] [--hosts=<platform>,...]`.
- **Answers**: one line of JSON each, exit 0 done, 1 a test failed, 2 refused.

## Protocols and handlers

- **A protocol is a context**: a protocol is the context of one data structure, written as a path, `cpi/task`.
- **Tuned to its parent**: each segment of the path tunes its concepts to its parent context.
- **An action is one name**: the action is the last segment of `<protocol>/<action>`.
- **One page per context**: a package describes its protocols in `protocols/`, an action's page at its key's path.
- **An action page**: what goes in and what comes out, its happy path's output.
- **The mapping**: a package registers its actions in `handlers/mapping.json`, keyed on `<protocol>/<action>` whole.
- **A mapping entry**: protocol, action, input variant, output variant, handler, `build` and `runtime`.
- **The handler**: `<org>/<module>/<function>`, a black box the package implements as it likes.
- **No action calls an action**: no handler requests another action through `<protocol>/<action>`.
- **Inside a handler**: a code path may use another handler where it makes sense.
- **An action is its happy path**: it may raise other data states, which action raises which not documented.
- **Data states**: documented with their data structure, not on the actions that raise them.
- **Descriptions in their own area**: a protocol in `protocols/`, a type in `types/`, a handler on its page in its module.
- **Attachments**: an answer's attachments are documented on its handler's page.
- **A README in every folder**: each node documented in situ, `protocols/` included.
- **Flags**: properties added on, not in the mapping, picked up where they are needed.
- **dry-run**: a global flag every action implements, doing everything but what writes or runs.
- **Log events**: dotted and camelCase, `cpi.task.updateBase.done`.

## The dispatcher

- **Written from the mapping**: `lib/dispatcher.js` writes a package's `main.js` and `test/run.js` from `handlers/mapping.json`.
- **The entries checked**: each entry's fields, its handler's module carried and its function exported, one refused nothing written.
- **The reserved entries**: `bundle/run`, `bundle/deploy` and `bundle/test <unit>`, generated from what the package has.
- **Its tests**: the generic ones in `test/generic/`, its own in `test/specific/`, each a unit run in its own process.
- **Its own tests in the sets**: each test in `test/specific/` goes first into `validate` and `full`, one named `<name>-in-situ` into `validate-in-situ`.
- **A handler's exec**: the caller's, its `log` and `step` kept.
- **dry-run passed on**: `--dry-run` goes to every handler.
- **A documentation package**: its `main.js` is a stub with no modules.

## Builder and package

- **A clone of the builder package**: a package carries two disjoint layers, the builder's generic layer and its own specific layer.
- **The generic layer**: `LICENSE`, `test/`'s page, runner and sets, `test/generic/`, `test-reports/README.md` and the builder's modules.
- **The generated output**: `main.js`, the test reports, `modules/`, its page and `third-party.json`, written and never edited.
- **The specific layer**: `package.json`, its pages, its entries, `protocols/`, `handlers/` and `test/specific/`.
- **Brought up to date by a diff**: the generic layer is updated without touching the specific layer, checked by `disjoint`.
- **Known issue**: the builder's own `bundle` actions keep their full pages in `external/`, with no `protocols/` of their own.
- **Known issue**: some overlaps remain: `package.json`'s `modules`, the README's menu, and the generated output fed by both layers.
- **Known issue**: a package takes all the generic tests, not only those it needs.
- **Known issue**: the tests are not yet invoked through a local `bundle` protocol.

## Tests

- **Run**: `brittle-bare test/*/*.test.js`, Bare installed, on stand-in roots made by `test/stand-in.js`.
