# test/

The tests of base-package-builder, a section per file, each test by its name.

## `assemble.test.js`

- a module copied as is: its state, LICENSE, a page and a dotfile, a record/ and a log below its top; not its git store, node_modules, record and log at its top
- its line, { modules, thirdParty, unresolved }; its modules/README.md, a link a module, no "our"

## `closure.test.js`

- closure: { modules, thirdParty, missing }: modules by name and by relative path, third-party all the way down; nothing else
- closure: also carried, omitted left out with what only it brings, a name nowhere reported

## `compare.test.js`

- the same bundles: Same, its test reports aside
- what the second adds, removes, changes; the resolutions and the addons; logged through exec
- a bundle not given: the usage thrown; a file not there: thrown

## `diff.test.js`

- not built, new, the same: each said
- differs: the files, the resolutions, the addons the entries'
- the package or a folder not given: the usage thrown

## `dispatcher.test.js`

- the stand-in assembled: its own modules, its dispatcher
- deploy.js answering 0: exit 0, its lines passed through, the folder made absolute, from the package's folder
- deploy.js answering 1, or anything else but 0: exit 1
- deploy.js throwing, or with no deploy export: its message the last line on standard error, exit 1
- no deploy.js: /deploy reserved, the line on standard error, exit 1, never handed to /run, --dry-run too
- no folder given: the usage on standard error, exit 1; --dry-run with deploy.js, as before
- the mapping: the declared records and the generated, each its flags; bundle/ a dry run, the / forms after; not a dry run, refused
- in situ: no record for a unit whose name ends -in-situ, nor for a set that names one, through the sets it names too; their / forms run
- checked when written: a malformed record refused, named, nothing written
- a malformed record refused by bundling and assembly alike: a line on standard error naming it, exit 2, nothing written
- HAICC_BUILD set: a record whose build flag is false refused, named, exit 2; without it, run; a / form unchecked
- no such record: refused, exit 2, its protocol the mapping's; one line, nothing on standard error
- the fallback, as before the handler mapping: anything else, none among it, /run, every argument run.js's; a record's form no record refused; bundle/run and /run given no target
- a handler: called with its form, flags and args; the command line's exec, its entries on standard error
- the command line's exec: kept to --log, info by default, a step its time, a step that throws logged, an unknown level refused, the levels named; another member refused, named
- the one output structure: a message and its attachments; a throw not ok, exit 1, its message the error's; a dry run the record
- a test record: its units each its own process, their lines on standard error, its report attached, its names in the form called
- bundle/deploy: the structure last, its steps on standard error; refused without deploy.js or a folder
- imported: run() returns the structure, never throws for a record, a test that cannot run its units neither, a target neither a record nor a / form refused, an unknown / form thrown as before; no handler loaded until called; the caller's exec wrapped, its log and step kept, run added
- a record declaring dryRun: --dry-run passed on, its handler called with dryRun in its form; without it false; a record without it the record said, nothing run
- exec.run(words): another record requested as on the command line, what it says returned; its entries under the outer target, the nested target inside the event; --log refused; a / form refused; the outer dry run carried in
- a documentation package: no records; bundle/ a dry run answers none, any other bundle/... refused, imported and on the command line; on the command line anything else nothing, as before
- bundled: bare <bundle> /deploy <folder>, from the bundle
- the split layout: the generic tests in test/generic/, its own in test/specific/ named in no set, each by its name; validate and full taking its own, one in situ validate-in-situ

## `generic.test.js`

- the generic layer's list: its paths, the generic tests, the modules; on it or not
- genericOf and ownOf: a folder's generic files; its own tests and its name, the generic modules' names aside
- disjoint: a package cloned from the builder package, its specific layer its own: none
- disjoint: a package overlapping: a generic path changed or gone, a module gone, its own on a generic path, a generic file naming its own; each said
- disjoint: a name in a path form only, never a word of the text

## `layers.test.js`

- modulesOf: the root's workspaces with a package.json, by the name they are imported by, else their folder's
- modulesIn: the <org>/<module> folders with a package.json, by name, else their folder's; node_modules/ not among them
- skipModule: its git store and node_modules/ anywhere; a record/ and a log at its top only
- skipThirdParty: its tests and .bin left out, the prebuilds of the platforms given only
- platformsOf: the root's assemble.platforms

## `licences.test.js`

- isLicence: a name beginning licence, license or notice, any case, anything after
- thirdPartyOf: a bundle's file, its third-party module; a nested node_modules/ its own
- the licence files of what was reached, from the assembled copy; none of what was not
- every reached module's licence files, the dispatcher's own third-party code too

## `platforms.test.js`

- assembled for the root's platforms: the prebuilds kept, the runtimes made executable, third-party.json and the README naming them; the package's own not read
- bundled for the root's platforms, the hosts given over them
- the package's organisation its folder's, none given; given, the one given

## `record.test.js`

- third-party.json: each its name, licence and where from (npm, an alias's real package, github:<org>/<repo>); no version, commit or integrity, no lockfile read

## `summary.test.js`

- summary: each failure a record, its test and its failed asserts with their actual and expected
- summary: a test that died keeps its failed asserts; a passing test carries none on; a failed test with none of its own

## `validate.test.js`

- valid: the modules, the third-party files, the licence files, each counted; logged through exec
- what is not the repository's, links and *.bare left out; an omitted module's stub left out, the package's omit over the root's
- each difference named: missing, not in the root, changed, not one of the root's, a licence missing
- the bundle or the root not given: the usage thrown

## `walk.test.js`

- walk: every file, sorted, each its kind: a link its target, a file its exec bit and size
- walk: a skip leaves out a path and all below it; a folder not there, nothing
