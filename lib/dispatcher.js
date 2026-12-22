// A package's dispatcher, written into the package's folder (generated,
// committed; package-assemble.js and package-bundle.js write it, the same
// from the same package). Its test run the one writer of its report: the
// set's top-level run, its units never; from the package only on failure,
// from the bundle always, into HAICC_REPORT_FOLDER and with
// HAICC_REPORT_CONTENT, which package-test.js sets; the set's report
// removed before it runs; every failure in it, a thrown error, no test
// ran and a refusal among them;
// lib/report.js's render written in (docs: README.md, "The dispatcher"):
//   main.js       the bundle's main, run(target, { args, flags, exec, dryRun,
//                 print, env }), two forms:
//                 <protocol>/<action>  an entry of its handler mapping: the
//                   package's (handlers/mapping/mapping.json, keyed on
//                   <protocol>/<action> whole, each entry checked here, a
//                   malformed one refused, thrown) and the generated,
//                   bundle's (bundle/run, a run.js; bundle/deploy, always,
//                   reserved; bundle/test <unit>, the unit an argument: a
//                   test, a set, modules[/<org>/<module>], the in-situ ones
//                   left out), each build true, runtime false; a handler
//                   loaded when called (its module's index.js, a literal
//                   path: bare-pack packs it), fn(exec, form): exec the
//                   caller's (else the command line's), as given;
//                   --dry-run passed on to every handler with the flags.
//                   One output structure, { target, ok, message, attachments },
//                   refused: refused true (exit 2). HAICC_BUILD in the
//                   environment: a standalone run, an entry run only if its
//                   build flag holds
//                 /...  today's entries by path, the aliases meanwhile,
//                   unchecked: /run, /protocol, /deploy, the tests
//                   (/test/<name>, /test/modules, /test/modules/<org>/<module>,
//                   the sets /test/<set>); every one named in its code, so
//                   bare-pack packs it. Started as the program with /deploy
//                   <folder>: the package unpacks itself there, its
//                   deploy.js's deploy({ dir, from, bare, print, printError })
//                   called, its answer the exit code (0, else 1); /deploy
//                   reserved, a package without deploy.js refusing it, never
//                   /run's
//                 anything else, none among it: on the command line /run,
//                   every argument run.js's, as before the handler mapping
//                   (the fallback, its callers rely on it; it goes with the
//                   / forms); imported, neither an entry nor a / form:
//                   refused, the one structure (returned, never thrown)
// test/run.js, a test set's command line through main.js, is the builder's
// fixed runner in the package's test/, not written here.
// docs: base-package-builder's README.md, "Protocols and handlers" and "The
// dispatcher".
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'bare-fs'
import { join, basename, dirname, resolve } from 'bare-path'
import lex from 'bare-module-lexer'
import { render, failureLine, reportPath, readablePath } from './report.js'

const ENTRIES = ['run', 'protocol', 'deploy']
const q = s => JSON.stringify(s)

// The mapping file, and an entry's fields, every one stated, no other (no
// flags: they are added on, not mapped): its protocol (a context path, one
// or more segments, cpi/task) and its action (one name, no /), its input
// and output variants (a name each until AVRO), its handler
// (<org>/<module>/<function>), and build (run standalone, from the bundle
// on its own) and runtime (in the runtime's mapping).
const MAPPING = 'handlers/mapping/mapping.json'
const FIELDS = ['protocol', 'action', 'input', 'output', 'handler', 'build', 'runtime']
const PROTOCOL = /^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/
const ACTION = /^[a-z0-9-]+$/
const HANDLER = /^[a-z0-9-]+\/[a-z0-9-]+\/[A-Za-z_$][\w$]*$/
// The entries every bundle has, generated: never in the mapping.
const RESERVED = ['bundle/run', 'bundle/deploy', 'bundle/test']
// In situ: a unit whose name ends -in-situ, a set that names one, whatever
// else it names (through the sets it names too); not a unit of bundle/test
// (they need a running mrepo), reached by their / form.
const inSitu = name => name.endsWith('-in-situ')
// A set's names, all the way down: its own, and those of each set it
// names, each set once.
function namesOf (set, sets, seen = new Set()) {
  if (seen.has(set)) return []
  seen.add(set)
  return (sets[set] ?? []).flatMap(n => [n, ...namesOf(`/test/${n}`, sets, seen)])
}

// What a module's index.js exports by a function's own name, read from its
// text (bare-module-lexer): its own exports, and what it exports from its
// files unrenamed (export { a } from); a re-export renamed (export { a as
// b } from) or of everything (export * from) not counted.
function exportsOf (file) {
  const text = readFileSync(file)
  const { exports, imports } = lex(text)
  const named = imports.filter(i => i.type & lex.constants.REEXPORT).flatMap(i => {
    const braces = /\{([^}]*)\}/.exec(text.toString('utf8', i.position[0], i.position[1]))
    return braces ? braces[1].split(',').map(n => n.trim()).filter(n => /^[\w$]+$/.test(n)) : []
  })
  return new Set([...exports.map(e => e.name), ...named])
}

// The package's mapping, handlers/mapping/mapping.json, an object of entries keyed
// on <protocol>/<action> whole, each checked: every field there and no
// other, build and runtime booleans and not both false, its protocol a
// path and its action one name, its key its protocol and action, not a
// generated one (bundle/run, bundle/deploy, bundle/test), its handler
// <org>/<module>/<function>, its handler's module carried and exporting the
// function by its own name. moduleOf(<org>/<module>): the folder of a
// module the package carries, null when it carries none such (the
// package's modules/ by default; the root's, for an assembly checking
// before it writes). No mapping file: no entries. -> { entries, problems },
// a problem named by its key.
const carried = folder => m => existsSync(join(folder, 'modules', m)) ? join(folder, 'modules', m) : null
export function checkMapping (folder, moduleOf = carried(folder)) {
  const file = join(folder, MAPPING)
  const entries = []
  const problems = []
  if (!existsSync(file)) return { entries, problems }
  let mapping = null
  try { mapping = JSON.parse(readFileSync(file, 'utf8')) } catch (err) { return { entries, problems: [`${MAPPING}: not JSON, ${err.message}`] } }
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) return { entries, problems: [`${MAPPING}: not an object of entries keyed on <protocol>/<action>`] }
  for (const [key, e] of Object.entries(mapping)) {
    const say = what => problems.push(`${MAPPING}, ${key}: ${what}`)
    if (!e || typeof e !== 'object' || Array.isArray(e)) { say('not an entry'); continue }
    const missing = FIELDS.filter(f => e[f] === undefined)
    if (missing.length) { say(`no ${missing.join(', ')}`); continue }
    const before = problems.length
    const other = Object.keys(e).filter(f => !FIELDS.includes(f))
    if (other.length) say(`${other.join(', ')}: not an entry's field`)
    if (typeof e.build !== 'boolean' || typeof e.runtime !== 'boolean') say('build and runtime, each true or false')
    else if (!e.build && !e.runtime) say('both flags false: neither run standalone nor in the runtime')
    if (typeof e.protocol !== 'string' || !PROTOCOL.test(e.protocol)) say(`its protocol, ${e.protocol}, not a path of names`)
    if (typeof e.action !== 'string' || !ACTION.test(e.action)) say(`its action, ${e.action}, not one name`)
    if (key !== `${e.protocol}/${e.action}`) say(`its protocol and action, ${e.protocol}/${e.action}, not its key`)
    if (RESERVED.includes(key)) say('reserved, a generated entry')
    if (typeof e.handler !== 'string' || !HANDLER.test(e.handler)) say(`its handler, ${e.handler}, not <org>/<module>/<function>`)
    else {
      const [org, mod, fn] = e.handler.split('/')
      const at = moduleOf(`${org}/${mod}`)
      if (!at) say(`its handler's module, ${org}/${mod}, not carried`)
      else if (!existsSync(join(at, 'index.js')) || !exportsOf(join(at, 'index.js')).has(fn)) say(`its handler, ${fn}, not exported by ${org}/${mod} by its own name`)
    }
    if (problems.length === before) entries.push(Object.fromEntries(FIELDS.map(f => [f, e[f]])))
  }
  return { entries, problems }
}
// The refusal, a line naming each problem: what the tools say on standard
// error, exit 2, before they write anything (package-assemble.js,
// package-bundle.js).
export const refusedLine = problems => `the handler mapping refused: ${problems.join('; ')}`

// The mapping, as the package's modules/ holds it: a problem thrown
// (writeDispatcher writes nothing then; its programs checked first).
function mappedOf (folder) {
  const { entries, problems } = checkMapping(folder)
  if (problems.length) throw new Error(refusedLine(problems))
  return entries
}

// The entries by <protocol>/<action>: the package's first, then the
// generated, bundle's, each build true, runtime false: bundle/run (a
// run.js), bundle/deploy (always: reserved), bundle/test (always, its unit
// an argument).
function entriesOf (folder, entries) {
  const all = {}
  for (const e of mappedOf(folder)) all[`${e.protocol}/${e.action}`] = e
  const made = (action, input, output) => ({ protocol: 'bundle', action, input, output, handler: null, build: true, runtime: false })
  if (entries.includes('run')) all['bundle/run'] = made('run', 'args', 'exit code')
  all['bundle/deploy'] = made('deploy', 'folder', 'deployed')
  all['bundle/test'] = made('test', 'unit', 'report')
  return all
}

// The units bundle/test takes, by name: each test unit and set but the
// in-situ ones, and modules where it carries modules with tests.
function testsOf (units, sets) {
  const names = []
  for (const s of Object.keys(sets)) if (!inSitu(s) && !namesOf(s, sets).some(inSitu)) names.push(s.slice('/test/'.length))
  if (Object.keys(units).some(u => u.startsWith('/test/modules/'))) names.push('modules')
  for (const u of Object.keys(units)) if (!inSitu(u)) names.push(u.slice('/test/'.length))
  return [...new Set(names)]
}

// The package's test folders, both layouts: split, the generic ones in
// test/generic/ (the generic layer's) and its own in test/specific/ (the
// specific layer's), those two names the layout's; the old one, mixed,
// each in test/ itself. -> [{ name, at }], at the folder's path from the
// package's: the mixed, then the generic, then its own, each in name order.
const LAYOUT = ['generic', 'specific']
function testFolders (folder) {
  const dirs = at => existsSync(join(folder, at)) ? readdirSync(join(folder, at)).sort().filter(n => statSync(join(folder, at, n)).isDirectory()) : []
  return [
    ...dirs('test').filter(n => !LAYOUT.includes(n)).map(n => ({ name: n, at: `test/${n}` })),
    ...LAYOUT.flatMap(l => dirs(`test/${l}`).map(n => ({ name: n, at: `test/${l}/${n}` })))
  ]
}
// The package's own tests in test/specific/, by name: named in no set,
// found there (setsOf).
const specificOf = folder => testFolders(folder).filter(f => f.at.startsWith('test/specific/')).map(f => f.name)

// The test units: the package's tests, a folder each (test/<name>/run.js,
// or split, test/generic/<name>/run.js and test/specific/<name>/run.js),
// the generic ones among them, each by its name (/test/<name>); and each
// carried module's unit tests, a folder each
// (modules/<org>/<module>/test/*/*.test.js: any .test.js directly in a
// folder of its test/, not flat in test/, not deeper).
// test/modules/ (test/generic/modules/) is the group of the latter: its
// units are the modules', not its run.js.
// A generic test without its folder (a package not yet brought to the
// template) is still found in the module that carries it.
function unitsOf (folder) {
  const units = {}
  for (const { name, at } of testFolders(folder)) {
    if (name !== 'modules' && !units[`/test/${name}`] && existsSync(join(folder, at, 'run.js'))) units[`/test/${name}`] = [`./${at}/run.js`]
  }
  // The info tests, every package that carries mrepo-base-info: its info
  // extracted from its own files (/test/info), or as a running mrepo's
  // runtime extracted it (/test/info-in-situ: MREPO, PACKAGE, SITU).
  const validate = join(folder, 'modules', 'pear-full-square', 'mrepo-base-info', 'validate')
  for (const n of ['info', 'info-in-situ']) if (!units[`/test/${n}`] && existsSync(join(validate, `${n}.test.js`))) units[`/test/${n}`] = [`./modules/pear-full-square/mrepo-base-info/validate/${n}.test.js`]
  // The code test, every package that carries pkgm-base-check: its modules
  // and its own code against the code rules (/test/code).
  // and its mrepo side: on its own (/test/mrepo), and as a running mrepo
  // holds it (/test/mrepo-in-situ: MREPO, PACKAGE, SITU).
  // and its structure: its files, its sets, its tests, a test of its own
  // for what it provides (/test/package).
  const checks = join(folder, 'modules', 'pear-full-square', 'pkgm-base-check', 'validate')
  for (const n of ['code', 'mrepo', 'mrepo-in-situ', 'package']) if (!units[`/test/${n}`] && existsSync(join(checks, `${n}.test.js`))) units[`/test/${n}`] = [`./modules/pear-full-square/pkgm-base-check/validate/${n}.test.js`]
  const modules = join(folder, 'modules')
  if (existsSync(modules)) {
    for (const org of readdirSync(modules).filter(n => n !== 'node_modules' && statSync(join(modules, n)).isDirectory()).sort()) {
      for (const mod of readdirSync(join(modules, org)).sort()) {
        const t = join(modules, org, mod, 'test')
        const dirs = existsSync(t) ? readdirSync(t).sort().filter(n => statSync(join(t, n)).isDirectory()) : []
        const files = dirs.flatMap(n => readdirSync(join(t, n)).sort().filter(f => f.endsWith('.test.js') && statSync(join(t, n, f)).isFile()).map(f => `${n}/${f}`))
        if (files.length) units[`/test/modules/${org}/${mod}`] = files.map(f => `./modules/${org}/${mod}/test/${f}`)
      }
    }
  }
  return units
}

// The sets: test/<set>.json, { description, tests: [<name>...] }. Split,
// the package's own tests, test/specific/, named in no set, found there:
// each first in validate and full, one named <name>-in-situ in
// validate-in-situ instead.
function setsOf (folder) {
  const test = join(folder, 'test')
  const sets = {}
  if (existsSync(test)) {
    for (const n of readdirSync(test).filter(n => n.endsWith('.json')).sort()) {
      const s = JSON.parse(readFileSync(join(test, n), 'utf8'))
      if (Array.isArray(s.tests)) sets[`/test/${n.slice(0, -5)}`] = s.tests
    }
  }
  const own = specificOf(folder)
  const into = (set, names) => { if (sets[set] && names.length) sets[set] = [...names, ...sets[set].filter(n => !names.includes(n))] }
  for (const s of ['/test/validate', '/test/full']) into(s, own.filter(n => !inSitu(n)))
  into('/test/validate-in-situ', own.filter(inSitu))
  return sets
}

function main (folder) {
  const entries = ENTRIES.filter(e => existsSync(join(folder, `${e}.js`)))
  const units = unitsOf(folder)
  const sets = setsOf(folder)
  const mapping = entriesOf(folder, entries)
  const handled = Object.entries(mapping).filter(([, e]) => e.handler)
  const L = []
  L.push(
    '// The package\'s dispatcher, its bundle\'s main (generated: base-package-builder\'s lib/dispatcher.js).',
    '// run(target, { args, flags, exec, dryRun, print, env }), two forms. <protocol>/<action>:',
    '// an entry of its handler mapping (the package\'s handlers/mapping/mapping.json and',
    '// the generated bundle/run, bundle/deploy, bundle/test <unit>), answering one',
    '// structure, { target, ok, message, attachments }, a refusal with refused',
    '// true; HAICC_BUILD in the environment, a standalone run: an entry run only',
    '// if its build flag holds. /...: today\'s entries by path, the aliases',
    '// meanwhile, unchecked. Started as the program (bare <package>.bundle',
    '// [target] ..., or bare main.js from its folder): the target (an entry:',
    '// its answer the last line, exit 0 ok, 1 not, 2 refused; bundle/run and',
    '// /run its program, the target taken off; a known path, /deploy <folder>',
    '// its unpacking; anything else, none among it, /run, every argument',
    '// run.js\'s, as before the handler mapping: the fallback).',
    '// A handler: fn(exec, form), exec the caller\'s as given (else the command',
    '// line\'s), --dry-run passed on to it with the flags (form.flags[\'dry-run\']).',
    '// Imported: nothing runs, no handler loaded. Docs: base-package-builder\'s',
    '// README.md, "The dispatcher".',
    "import os from './modules/node_modules/bare-os/index.js'",
    "import { URL, fileURLToPath } from './modules/node_modules/bare-url/index.js'",
    "import path from './modules/node_modules/bare-path/index.js'",
    "import { spawn } from './modules/node_modules/bare-subprocess/index.js'",
    '',
    '// The entry points.',
    'const ENTRIES = {',
    ...entries.map(e => `  ${q('/' + e)}: () => import(${q('./' + e + '.js')}),`),
    '}',
    '// The test units, each run in one process: the package\'s tests, each',
    '// carried module\'s unit tests.',
    'const UNITS = {',
    ...Object.entries(units).map(([k, files]) => `  ${q(k)}: () => Promise.all([${files.map(f => `import(${q(f)})`).join(', ')}]),`),
    '}',
    '// The test sets: their tests by name (modules: every module\'s unit tests).',
    `const SETS = ${JSON.stringify(sets)}`,
    '// The units bundle/test takes, by name: the tests and sets but the in-situ ones.',
    `const TESTS = ${JSON.stringify(testsOf(units, sets))}`,
    '// The handler mapping, each entry by its <protocol>/<action>: the package\'s',
    '// (handlers/mapping/mapping.json), then the generated (bundle/run, bundle/deploy,',
    '// bundle/test), each build true, runtime false.',
    'const MAPPING = {',
    ...Object.entries(mapping).map(([k, e]) => `  ${q(k)}: ${JSON.stringify(e)},`),
    '}',
    '// Each mapped entry\'s handler: its module loaded when it is called.',
    'const HANDLERS = {',
    ...handled.map(([k, e]) => `  ${q(k)}: () => import(${q(`./modules/${e.handler.split('/').slice(0, 2).join('/')}/index.js`)}),`),
    '}',
    '',
    '// What a target runs: its units (a set, /test/modules, a unit); null: none.',
    'export function expand (target) {',
    "  if (UNITS[target]) return [target]",
    "  if (target === '/test/modules') return Object.keys(UNITS).filter(u => u.startsWith('/test/modules/'))",
    "  if (SETS[target]) return SETS[target].flatMap(n => expand(`/test/${n}`) ?? [])",
    '  return null',
    '}',
    '',
    '// The program to start a unit with: this bundle, else this main.js (its folder).',
    "const bundle = import.meta.url.includes('.bundle/') ? import.meta.url.slice(0, import.meta.url.indexOf('.bundle/') + '.bundle'.length) : null",
    "export const self = new URL(bundle ?? import.meta.url).pathname",
    '',
    '// The test run\'s report, its one writer: the top-level run of a set',
    '// (bundle/test <unit>, /test/<set>), the units never. From the package,',
    '// development: into its folder, only on failure, without content. From',
    '// the bundle, the pre-release: into the folder told (HAICC_REPORT_FOLDER),',
    '// always, with the content told (HAICC_REPORT_CONTENT); not told, nothing.',
    '// test-reports/<set>/<set>.json and <set>.md (render, lib/report.js\'s,',
    '// written in below), the set\'s report removed before the run.',
    `const PACKAGE = ${q(`${basename(dirname(resolve(folder)))}/${basename(resolve(folder))}`)}`,
    "const reportFolder = () => bundle ? (os.hasEnv('HAICC_REPORT_FOLDER') ? os.getEnv('HAICC_REPORT_FOLDER') : null) : fileURLToPath(new URL('.', import.meta.url))",
    '// A set\'s report, as data and to read, by set (lib/report.js\'s, written in).',
    'const { join, dirname } = path',
    `const reportPath = ${reportPath.toString()}`,
    `const readablePath = ${readablePath.toString()}`,
    '// The run\'s report written: from the package only on failure.',
    'async function writeReport (set, result) {',
    '  const folder = reportFolder()',
    '  if (!folder || (!bundle && result.ok)) return',
    "  const fs = await import('./modules/node_modules/bare-fs/index.js')",
    "  const content = bundle && os.hasEnv('HAICC_REPORT_CONTENT') ? { content: os.getEnv('HAICC_REPORT_CONTENT') } : {}",
    "  // time: the report's date, its run's end",
    '  const r = { package: PACKAGE, ...content, bare: Bare.version, date: new Date().toISOString(), set, ok: result.ok, units: result.units }',
    '  fs.mkdirSync(join(folder, dirname(reportPath(set))), { recursive: true })',
    "  fs.writeFileSync(join(folder, reportPath(set)), JSON.stringify(r, null, 2) + '\\n')",
    '  fs.writeFileSync(join(folder, readablePath(set)), render(r))',
    '}',
    '// A set run, its report around it: removed first, written after; a throw',
    '// written as a failure, then thrown on. fn: the run, -> { ok, units }.',
    'async function reported (set, fn) {',
    '  const folder = reportFolder()',
    "  if (folder) (await import('./modules/node_modules/bare-fs/index.js')).rmSync(join(folder, dirname(reportPath(set))), { recursive: true, force: true })",
    '  let result',
    '  // catch: a throw written as a failure, thrown on',
    '  try { result = await fn() } catch (err) {',
    '    await writeReport(set, { ok: false, units: [] })',
    '    throw err',
    '  }',
    '  await writeReport(set, result)',
    '  return result',
    '}',
    '// A set refused: its report, a failure with no units (a name a set could have).',
    "const refusedReport = name => /^[\\w-]+$/.test(name ?? '') ? reported(name, async () => ({ ok: false, units: [] })) : null",
    "// The report to read, from the report (lib/report.js's, written in).",
    render.toString(),
    '',
    '// Every target in the / form: the entries, the sets, the modules, the units.',
    "const slashForms = () => [...Object.keys(ENTRIES), ...Object.keys(SETS), ...(Object.keys(UNITS).some(u => u.startsWith('/test/modules/')) ? ['/test/modules'] : []), ...Object.keys(UNITS)]",
    '',
    '// The <protocol>/<action> form: a target under a protocol the mapping has',
    '// (bundle always).',
    "const PROTOCOLS = [...new Set(['bundle', ...Object.values(MAPPING).map(e => e.protocol)])]",
    "const isEntry = target => typeof target === 'string' && PROTOCOLS.some(p => target.startsWith(`${p}/`))",
    '// The / form: a target by path.',
    "const isSlash = target => typeof target === 'string' && target.startsWith('/')",
    '// Imported, neither an entry nor a / form (another protocol, an unknown',
    '// first argument, none): refused, the one structure, never thrown.',
    "const unknown = target => refusal(target || null, target ? `Refused: no such target, ${target}: neither an entry nor a / form (a dry run of bundle/ lists them).` : 'Refused: no target, name an entry or a / form (a dry run of bundle/ lists them).')",
    '',
    '// imported: a target in the <protocol>/<action> form answers the one',
    '// structure (a refusal returned, never thrown), one neither an entry nor a',
    '// / form refused alike; a / form as before (an unknown one thrown); args',
    '// and flags a handler\'s, dryRun passed on to it with the flags, exec the',
    '// caller\'s (else the command line\'s), print a test\'s unit lines and a',
    '// deploy\'s steps (else standard error), env added to each unit\'s environment.',
    'export async function run (target = \'/run\', { args = [], flags = {}, exec = null, dryRun = false, print = null, env = null } = {}) {',
    '  if (isEntry(target)) return answerFor(target, { args, flags, exec, dryRun, print, env, imported: true })',
    '  if (!isSlash(target)) return unknown(target)',
    "  if (target === '/') {",
    '    if (dryRun) return slashForms()',
    "    throw new Error('/ is not run: name an entry (a dry run lists them)')",
    '  }',
    '  if (ENTRIES[target]) return dryRun ? [target] : ENTRIES[target]()',
    '  const units = expand(target)',
    "  if (!units) throw new Error(`no such entry: ${target}`)",
    '  if (dryRun) return units',
    "  if (SETS[target]) return reported(target.slice('/test/'.length), () => runUnits(target, units, { print, env }))",
    '  return runUnits(target, units, { print, env })',
    '}',
    '',
    '// A standalone run: HAICC_BUILD in the environment (set, any value), read',
    '// at each run; a unit started inherits it.',
    "const standalone = () => os.hasEnv('HAICC_BUILD')",
    '// The one output structure; a refusal, the dispatcher\'s own, before anything runs.',
    'const answer = (target, ok, message, attachments = []) => ({ target, ok, message, attachments })',
    'const refusal = (target, message) => ({ target, ok: false, refused: true, message, attachments: [] })',
    '// A unit\'s name in the form called (/test/x: bundle/test x).',
    "const called = unit => `bundle/test ${unit.slice('/test/'.length)}`",
    '',
    '// The levels, the most kept first: error and warn always.',
    "const LEVELS = ['error', 'warn', 'info', 'verbose', 'debug']",
    '// An entry\'s name in a log event, JS style: its protocol\'s segments and its',
    '// action, dotted, each camelCase (bundle/base-push: bundle.basePush).',
    "const eventOf = (protocol, action) => [...protocol.split('/'), action].map(s => s.replace(/-([a-z0-9])/g, (m, c) => c.toUpperCase())).join('.')",
    '// The command line\'s exec: log(level, event, line) and step(event, line, fn,',
    '// level = \'verbose\'), each entry a line on standard error: <level>',
    '// <protocol>.<action>.<event>: <line>, JS style, a step\'s',
    '// (<ms> ms) after it, its line said once its result is there (a function of',
    '// it), a step that throws logged, then thrown on; kept to the level given',
    '// (info by default; one of LEVELS, answerFor refusing another). Another',
    '// member refused, named.',
    "function execOf (protocol, action, level = 'info') {",
    '  const most = Math.max(LEVELS.indexOf(level), 1)',
    '  const name = eventOf(protocol, action)',
    "  // console: the command line's exec, its entries on standard error",
    // console: the generated exec's entries on standard error, the command line's log
    '  const out = line => console.error(line)',
    '  const log = (lvl, event, line) => { if (LEVELS.indexOf(lvl) <= most) out(`${lvl} ${name}.${event}: ${line}`) }',
    "  const step = async (event, line, fn, lvl = 'verbose') => {",
    '    // time: the exec measures a step for the action',
    // time: the generated exec measures a step for the action, as the execution does
    '    const began = Date.now()',
    '    let r',
    '    try { r = await fn() } catch (err) {',
    "      log(lvl, event, `${(typeof line === 'function' ? event : line).replace(/\\.$/, '')}: failed, ${err.message} (${Date.now() - began} ms)`)", // time: the generated exec measures a step for the action, its time said
    '      throw err',
    '    }',
    "    log(lvl, event, `${typeof line === 'function' ? line(r) : line} (${Date.now() - began} ms)`)", // time: the generated exec measures a step for the action, its time said
    '    return r',
    '  }',
    '  return new Proxy({ log, step }, {',
    '    get (given, k) {',
    "      if (typeof k !== 'string' || k === 'then' || k in given) return given[k]",
    "      throw new Error(`exec.${k}: not given here, a standalone run's exec has log and step only`)",
    '    }',
    '  })',
    '}',
    '',
    '// A target in the <protocol>/<action> form answered: refused (an unknown',
    '// --log level, bundle/ not a dry run, no such entry, not build under',
    '// HAICC_BUILD, bundle/deploy without deploy.js or a folder, bundle/test',
    '// without a unit it takes, bundle/run imported), a dry run (the targets',
    '// attached: bundle/ every entry, its flags, then the / forms; a test its',
    '// units; bundle/run and bundle/deploy the entry), or run: a test its units,',
    '// each its own process (its unit lines through print), its result attached',
    '// as report, its names in the form called; bundle/deploy the package',
    '// unpacked (its steps through print); a mapped handler, fn(exec, form),',
    '// exec the caller\'s as given, else the command line\'s, form { protocol,',
    '// action, uri, args, flags }, --dry-run among the flags on a dry run, its',
    '// message and attachments (a text: its message), a throw not ok, its',
    '// message the error\'s.',
    "async function answerFor (target, { args = [], flags = {}, exec = null, dryRun = false, print = null, env = null, level = 'info', imported = false }) {",
    "  if (!LEVELS.includes(level)) return refusal(target, `Refused: --log=${level}, not a level: ${LEVELS.join(', ')}.`)",
    "  if (target === 'bundle/') {",
    "    if (!dryRun) return refusal(target, 'Refused: bundle/ is not run, name an entry (a dry run lists them).')",
    '    const listed = Object.entries(MAPPING).map(([t, e]) => ({ target: t, build: e.build, runtime: e.runtime }))',
    "    return answer(target, true, `Dry run: bundle/, ${listed.length} entries and the / forms, nothing run.`, [{ name: 'targets', type: 'targets', value: [...listed, ...slashForms()] }])",
    '  }',
    '  const e = MAPPING[target]',
    '  if (!e) return refusal(target, `Refused: no such entry, ${target} (a dry run of bundle/ lists them).`)',
    '  if (!e.build && standalone()) return refusal(target, `Refused: ${target} is not run standalone, its build flag false (HAICC_BUILD set).`)',
    "  if (target === 'bundle/deploy' && !ENTRIES['/deploy']) return refusal(target, 'Refused: bundle/deploy, no deploy.js: this package cannot unpack itself.')",
    "  // console: a test's unit lines, a deploy's steps, on standard error unless the caller takes them",
    // console: the generated main's unit lines and deploy steps on standard error, unless the caller takes them
    '  const out = print ?? (line => console.error(line))',
    "  if (target === 'bundle/test') {",
    '    const [name] = args',
    "    if (!TESTS.includes(name)) {",
    '      if (!dryRun) await refusedReport(name)',
    "      return refusal(target, name ? `Refused: bundle/test ${name}, no such unit (bundle/test takes ${TESTS.join(', ')}).` : `Refused: bundle/test needs a unit, bundle/test <unit>: ${TESTS.join(', ')}.`)",
    '    }',
    '    const asked = `bundle/test ${name}`',
    '    const units = expand(`/test/${name}`)',
    "    const counted = `${units.length} ${units.length === 1 ? 'unit' : 'units'}`",
    "    if (dryRun) return answer(target, true, `Dry run: ${asked}, ${counted}, nothing run.`, [{ name: 'targets', type: 'targets', value: units.map(called) }])",
    '    let result',
    '    try {',
    '      result = await reported(name, async () => {',
    '        const r = await runUnits(`/test/${name}`, units, { print: out, env, name: called })',
    '        return { ...r, units: r.units.map(u => ({ ...u, unit: called(u.unit) })) }',
    '      })',
    '    } catch (err) {',
    "      // catch: its units not run (the instance not made, a unit not started): not ok, the error's text",
    '      return answer(target, false, `Failed: ${asked}, ${err?.message ?? String(err)}`)',
    '    }',
    '    const report = { target: asked, ok: result.ok, units: result.units }',
    '    const failed = report.units.filter(u => !u.ok)',
    "    const message = failed.length ? [`Failed: ${asked}, ${failed.length} of ${counted}.`, ...failed.map(u => `${u.unit}: ${u.failures.map(failureLine).join('; ') || 'failed'}`)].join('\\n') : `Passed: ${asked}, ${counted}.`",
    "    return answer(target, report.ok, message, [{ name: 'report', type: 'report', value: report }])",
    '  }',
    "  // a dry run of a generated entry with no handler (bundle/run, bundle/deploy): the entry",
    "  if (dryRun && !e.handler) return answer(target, true, `Dry run: ${target}, nothing run.`, [{ name: 'targets', type: 'targets', value: [e] }])",
    "  if (target === 'bundle/run' && imported) return refusal(target, 'Refused: bundle/run is a program, run from the command line, not imported.')",
    "  if (target === 'bundle/deploy') {",
    '    const [folder] = args',
    "    if (!folder) return refusal(target, 'Refused: bundle/deploy needs a folder, bundle/deploy <folder>.')",
    '    try {',
    '      const { code, dir } = await deployWith(folder, out, out)',
    '      return code === 0 ? answer(target, true, `Deployed: the package unpacked into ${dir}.`) : answer(target, false, `Not deployed: its deploy answered ${code} for ${dir}.`)',
    '    } catch (err) {',
    "      // catch: what the package's deploy threw, or its entry failing to load: not ok, its message the answer's",
    '      return answer(target, false, err?.message ?? String(err))',
    '    }',
    '  }',
    '  try {',
    '    const m = await HANDLERS[target]()',
    "    const fn = m[e.handler.slice(e.handler.lastIndexOf('/') + 1)]",
    "    const a = await fn(exec ?? execOf(e.protocol, e.action, level), { protocol: e.protocol, action: e.action, uri: ['.'], args, flags: dryRun ? { ...flags, 'dry-run': true } : flags })",
    "    return typeof a === 'string' ? answer(target, true, a) : answer(target, true, a?.message ?? '', a?.attachments ?? [])",
    '  } catch (err) {',
    "    // catch: what the handler threw, or its module failing to load: not ok, its message the answer's",
    '    return answer(target, false, err?.message ?? String(err))',
    '  }',
    '}',
    '',
    '// An entry\'s arguments on the command line: --x=y a flag { x: \'y\' }, --x',
    '// { x: true }, the rest args; --dry-run the dispatcher\'s, passed on to a',
    '// handler with the flags; --log=<level> the dispatcher\'s.',
    'function parsed (argv) {',
    "  const out = { args: [], flags: {}, dryRun: false, level: 'info' }",
    '  for (const a of argv) {',
    "    if (a === '--dry-run') out.dryRun = true",
    "    else if (a.startsWith('--log=')) out.level = a.slice('--log='.length)",
    "    else if (a.startsWith('--') && a.includes('=')) out.flags[a.slice(2, a.indexOf('='))] = a.slice(a.indexOf('=') + 1)",
    "    else if (a.startsWith('--')) out.flags[a.slice(2)] = true",
    '    else out.args.push(a)',
    '  }',
    '  return out',
    '}',
    '',
    "// brittle's summary: '# tests = a/b pass', '# asserts = c/d pass'. A",
    "// failed test: '# <name>' heading it, its failed asserts indented below",
    "// ('    not ok n - message', its YAML block after: actual, expected),",
    "// then 'not ok n - name' at the top level. Each failure a record, so its",
    "// reader acts on it exactly: { test, asserts: [{ message, actual,",
    "// expected }], died? }; died: the test ended with no result line (a",
    "// throw, a timeout), its failed asserts kept. A value on its key's line",
    "// or on the more indented lines after it (an array, an object, a text",
    "// block), joined, cut to 200 characters.",
    "export function summary (tap) {",
    "  const count = re => { const m = tap.match(re); return m ? { passed: Number(m[1]), total: Number(m[2]) } : null }",
    "  const lines = tap.split('\\n')",
    "  const failures = []",
    "  let test = null",
    "  let failed = []",
    "  const close = died => { if (failed.length || died === false) failures.push({ test: test ?? '(a test not named)', asserts: failed, ...(died ? { died: true } : {}) }); failed = [] }",
    "  const stop = j => j >= lines.length || /^\\s*(?:not )?ok \\d+/.test(lines[j]) || /^\\s*\\.\\.\\.\\s*$/.test(lines[j]) || /^# /.test(lines[j])",
    "  for (let i = 0; i < lines.length; i++) {",
    "    const l = lines[i]",
    "    const a = l.match(/^(\\s+)not ok \\d+ - (.*?)(?: # (?:time = .*|todo.*|skip.*))?$/i)",
    "    if (a) {",
    "      const assert = { message: a[2], actual: null, expected: null }",
    "      const indent = a[1].length + 2",
    "      for (let j = i + 1; !stop(j); j++) {",
    "        const m = lines[j].match(/^(\\s+)(actual|expected):(?: (.*))?$/)",
    "        if (!m || m[1].length !== indent) continue",
    "        const inline = (m[3] ?? '').trim()",
    "        const more = []",
    "        for (let k = j + 1; !stop(k) && lines[k].match(/^\\s*/)[0].length > indent; k++) more.push(lines[k].trim())",
    "        assert[m[2]] = [inline === '|' || inline === '>' || inline === '|-' ? '' : inline, ...more].filter(Boolean).join(' ').slice(0, 200)",
    "      }",
    "      failed.push(assert)",
    "      continue",
    "    }",
    "    const h = l.match(/^# (.*)$/)",
    "    if (h && !/^# (?:tests|asserts|pass|fail|time|ok|not ok)\\b/.test(l)) { close(true); test = h[1]; continue }",
    "    if (/^ok \\d+/.test(l)) { failed = []; test = null; continue }",
    "    if (/^not ok \\d+/.test(l)) {",
    "      test = l.replace(/^not ok \\d+ - /, '').replace(/ # time = .*$/, '')",
    "      close(false)",
    "      test = null",
    "    }",
    "  }",
    "  close(true)",
    "  return { tests: count(/^# tests = (\\d+)\\/(\\d+)/m), asserts: count(/^# asserts = (\\d+)\\/(\\d+)/m), failures }",
    "}",
    "// A failure said in a line (lib/report.js's, written in): its test, then",
    "// each failed assert with its values; died said.",
    `export const failureLine = ${failureLine.toString()}`,
    '',
    '// The units, each its own process (bare <program> <unit>), in order: the',
    "// result { target, ok, units: [{ unit, ok, tests, asserts, failures }] }.",
    '// A floating instance: from a bundle, the package expanded into a temporary',
    "// folder (its files; each native addon put back where require.addon looks,",
    "// from the addons beside the bundle; the links to the modules by name), its",
    '// main.js the program the units run with; removed after. From the',
    '// package\'s folder: none needed.',
    'export async function instantiate () {',
    '  if (!bundle) return { program: self, remove: () => {} }',
    "  const fs = await import('./modules/node_modules/bare-fs/index.js')",
    "  const { default: Bundle } = await import('./modules/node_modules/bare-bundle/index.js')",
    "  const path = await import('./modules/node_modules/bare-path/index.js')",
    '  const file = new URL(bundle).pathname',
    '  const b = Bundle.from(fs.readFileSync(file))',
    "  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'package-'))",
    '  for (const key of Object.keys(b.files)) {',
    '    fs.mkdirSync(path.dirname(path.join(dir, key)), { recursive: true })',
    '    fs.writeFileSync(path.join(dir, key), b.read(key))',
    '  }',
    "  const platform = `${os.platform()}-${os.arch()}`",
    '  // an addon resolved for several platforms: a condition each (its os, its',
    '  // arch), this one chosen, as Bare chooses when it runs the bundle',
    '  const pick = v => {',
    "    if (typeof v === 'string' || !v) return v || null",
    "    for (const [k, w] of Object.entries(v)) if (k === os.platform() || k === os.arch() || k === 'default') { const r = pick(w); if (r) return r }",
    '    return null',
    '  }',
    '  for (const [from, map] of Object.entries(b.resolutions)) {',
    '    for (const to of Object.values(map)) {',
    '      const addon = pick(to?.addon)',
    "      if (!addon || !from.startsWith('/modules/node_modules/')) continue",
    "      const parts = from.slice('/modules/node_modules/'.length).split('/')",
    "      const pkg = parts[0].startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]",
    "      const name = JSON.parse(b.read(`/modules/node_modules/${pkg}/package.json`)).name.replace('/', '+')",
    "      const target = path.join(dir, 'modules', 'node_modules', pkg, 'prebuilds', platform, `${name}.bare`)",
    '      fs.mkdirSync(path.dirname(target), { recursive: true })',
    "      fs.copyFileSync(path.join(path.dirname(file), addon.replace(/^\\/\\.\\.\\//, '')), target)",
    '    }',
    '  }',
    "  const mods = path.join(dir, 'modules')",
    "  for (const org of fs.readdirSync(mods).filter(n => n !== 'node_modules')) {",
    '    if (!fs.statSync(path.join(mods, org)).isDirectory()) continue',
    '    for (const mod of fs.readdirSync(path.join(mods, org))) {',
    "      const pj = path.join(mods, org, mod, 'package.json')",
    '      if (!fs.existsSync(pj)) continue',
    "      const link = path.join(mods, 'node_modules', JSON.parse(fs.readFileSync(pj, 'utf8')).name)",
    '      if (!fs.existsSync(link)) { fs.mkdirSync(path.dirname(link), { recursive: true }); fs.symlinkSync(path.relative(path.dirname(link), path.join(mods, org, mod)), link) }',
    '    }',
    '  }',
    "  return { program: path.join(dir, 'main.js'), remove: () => fs.rmSync(dir, { recursive: true, force: true }) }",
    '}',
    '',
    '// env: added to each unit\'s environment (runtime run: MREPO, the mrepo\'s',
    '// directory, and PACKAGE, for the in-situ tests). name: a unit\'s name as',
    '// its heading says it (the form called); each unit started by its / form.',
    'export async function runUnits (target, units, { program = null, print = null, env = null, name = u => u } = {}) {',
    '  const instance = program ? { program, remove: () => {} } : await instantiate()',
    '  try { return await runEach(target, units, instance.program, print, env, name) } finally { instance.remove() }',
    '}',
    '',
    'async function runEach (target, units, program, print, extra, name) {',
    '  const env = extra ? { ...Object.fromEntries(os.getEnvKeys().map(k => [k, os.getEnv(k)])), ...extra } : undefined',
    '  const results = []',
    '  for (const u of units) {',
    '    if (print) print(`# ${name(u)}`)',
    '    results.push(await new Promise(resolve => {',
    "      const child = spawn(os.execPath(), [program, u], { stdio: ['ignore', 'pipe', 'pipe'], ...(env ? { env } : {}) })",
    "      let out = ''",
    "      child.stdout.on('data', d => { out += d; if (print) for (const l of d.toString().split('\\n')) if (l) print(l) })",
    "      child.stderr.on('data', d => { out += d })",
    "      // a unit that reports no summary ran no test: not a pass (one that has",
    "      // nothing to test says so: a dummy, reported as 0 of 0)",
    "      child.on('exit', code => { const s = summary(out); if (!s.tests) s.failures.push({ test: 'no test ran: no summary reported', asserts: [] }); resolve({ unit: u, ok: code === 0 && !s.failures.length, ...s }) })",
    '    }))',
    '  }',
    '  return { target, ok: results.every(r => r.ok), units: results }',
    '}',
    '',
    '// The package unpacked into a folder, its deploy.js\'s deploy({ dir, from,',
    '// bare, print, printError }) called: dir the folder, made absolute; from',
    '// this bundle, else the package\'s folder (a path, no trailing /); bare the',
    '// Bare running; print and printError a line each. -> { code, dir }, code',
    '// its answer; what it throws thrown on.',
    'async function deployWith (folder, print, printError) {',
    "  const path = await import('./modules/node_modules/bare-path/index.js')",
    "  const m = await ENTRIES['/deploy']()",
    "  if (typeof m.deploy !== 'function') throw new Error('deploy.js has no deploy export: this package cannot unpack itself')",
    '  const at = fileURLToPath(bundle ?? import.meta.url)',
    '  const from = bundle ? at : path.dirname(at)',
    '  const dir = path.resolve(os.cwd(), folder)',
    '  return { code: await m.deploy({ dir, from, bare: os.execPath(), print, printError }), dir }',
    '}',
    '',
    '// /deploy started as the program (bare <package> /deploy <folder>): the',
    '// package unpacks itself into the folder (deployWith), print and',
    '// printError a line of standard output, of standard error. Its answer the',
    '// exit code: 0 deployed, anything else 1; what it throws, its message the',
    '// last line on standard error, exit 1. Reserved: without deploy.js,',
    '// refused, never handed to /run.',
    'async function deployInto (folder) {',
    "  // console: the program's own answer, a refusal or a failure on standard error",
    // console: the generated main's own answer: no deploy entry, on standard error
    "  if (!ENTRIES['/deploy']) { console.error('no deploy entry: this package cannot unpack itself'); Bare.exitCode = 1; return }",
    // console: the generated main's own answer: its usage, on standard error
    "  if (!folder) { console.error('usage: /deploy <folder>'); Bare.exitCode = 1; return }",
    '  try {',
    "    // console: the package's own lines, a line of standard output, of standard error",
    // console: the generated main hands the package's deploy a line of standard output, of standard error
    '    const { code } = await deployWith(folder, line => console.log(line), line => console.error(line))',
    '    Bare.exitCode = code === 0 ? 0 : 1',
    '  } catch (err) {',
    "    // catch: what the package's deploy threw, or its entry failing to load: said last, exit 1",
    // console: the generated main says what the package's deploy threw, last on standard error
    '    console.error(err?.message ?? String(err))',
    '    Bare.exitCode = 1',
    '  }',
    '}',
    '',
    '// Started as the program: this bundle, or this main.js, is what Bare was started with.',
    "const started = Bare.argv[1] ? new URL(Bare.argv[1], `file://${os.cwd()}/`).href : null",
    "if (started && (started === (bundle ?? import.meta.url))) {",
    '  const target = Bare.argv[2]',
    "  const dryRun = Bare.argv.includes('--dry-run')",
    "  if (isSlash(target) && UNITS[target]) await UNITS[target]() // a unit: its tests here, brittle's report, its exit code",
    "  else if (target === 'bundle/run' && MAPPING[target]) {",
    '    // the program: run.js sees no target, every other argument as given',
    '    Bare.argv.splice(2, 1)',
    "    await ENTRIES['/run']()",
    '  } else if (isEntry(target)) {',
    '    const r = await answerFor(target, parsed(Bare.argv.slice(3)))',
    "    // console: the answer, one line on standard output, last",
    // console: the generated main's output as the program: an entry's answer, last on standard output
    '    console.log(JSON.stringify(r))',
    '    Bare.exitCode = r.refused ? 2 : r.ok ? 0 : 1',
    "  } else if (target === '/deploy' && !(dryRun && ENTRIES['/deploy'])) await deployInto(Bare.argv[3])",
    "  else if (isSlash(target) && (target === '/' || expand(target) || ENTRIES[target] && target !== '/run')) {",
    // console: the generated main's output as the program: each unit's lines on standard output
    '    const r = await run(target, { dryRun, print: line => console.log(line) })',
    // console: the generated main's output as the program: a dry run's entries, a protocol's actions
    "    if (dryRun || target === '/protocol') console.log(JSON.stringify(dryRun ? r : Object.keys(r)))",
    // console: the generated main's output as the program: the result last
    '    else { console.log(JSON.stringify(r)); Bare.exitCode = r.ok ? 0 : 1 }',
    "  } else if (ENTRIES['/run']) {",
    "    // the fallback, as before the handler mapping: anything else, none among it (an",
    "    // unknown / form, a folder's absolute path among it), /run, every argument run.js's;",
    "    // /run itself taken off, as bundle/run (run.js sees no target)",
    "    if (target === '/run') Bare.argv.splice(2, 1)",
    "    await run('/run')",
    '  }',
    '}',
    ''
  )
  return L.join('\n')
}

// A package with nothing to dispatch: no entry point, no modules to run its
// tests with; its
// files read from its bundle (its READMEs, into an mrepo's help layer).
// No entries: bundle/ (a dry run) answers none, any other bundle/... refused,
// imported and on the command line alike; imported, / (a dry run) none and
// any other / form thrown, as before, anything else refused; on the command
// line anything but bundle/... nothing, as before (no modules: Bare's own
// globals).
const DOCS = [
  '// A documentation package\'s main (generated: base-package-builder\'s lib/dispatcher.js): no',
  '// entry point, nothing to run, no entries; its files are read from its bundle.',
  '// The <protocol>/<action> form answered as every bundle answers it, one structure,',
  '// { target, ok, message, attachments }: bundle/, a dry run, no entries; any',
  '// other bundle/... refused (exit 2 on the command line). Imported: / a dry',
  '// run, none; another / form thrown; anything else refused. On the command',
  '// line, anything but bundle/...: nothing.',
  'export async function run (target = \'/run\', { dryRun = false } = {}) {',
  "  if (target === 'bundle/') return dryRun ? { target, ok: true, message: 'Dry run: bundle/, no entries: a documentation package.', attachments: [{ name: 'targets', type: 'targets', value: [] }] } : { target, ok: false, refused: true, message: 'Refused: bundle/ is not run, name an entry (a dry run lists them).', attachments: [] }",
  "  if (typeof target === 'string' && target.startsWith('bundle/')) return { target, ok: false, refused: true, message: `Refused: no such entry, ${target} (a documentation package: no entries).`, attachments: [] }",
  "  if (typeof target !== 'string' || !target.startsWith('/')) return { target: target || null, ok: false, refused: true, message: target ? `Refused: no such target, ${target} (a documentation package: nothing to run).` : 'Refused: no target (a documentation package: nothing to run).', attachments: [] }",
  "  if (target === '/' && dryRun) return []",
  '  throw new Error(`no such entry: ${target} (a documentation package: nothing to run)`)',
  '}',
  '',
  '// Started as the program: this bundle, or this main.js, is what Bare was started with.',
  "const self = import.meta.url.includes('.bundle/') ? import.meta.url.slice(0, import.meta.url.indexOf('.bundle/') + '.bundle'.length) : import.meta.url",
  "const target = Bare.argv[2]",
  "if (Bare.argv[1] && new URL(Bare.argv[1], 'file:///').href === self && typeof target === 'string' && target.startsWith('bundle/')) {",
  "  const r = await run(target, { dryRun: Bare.argv.includes('--dry-run') })",
  '  // console: the answer, one line on standard output',
  // console: a documentation package's main as the program: its answer, one line on standard output
  '  console.log(JSON.stringify(r))',
  '  Bare.exitCode = r.refused ? 2 : 0',
  '}',
  ''
].join('\n')

export function writeDispatcher (folder) {
  if (!ENTRIES.some(e => existsSync(join(folder, `${e}.js`))) && !existsSync(join(folder, 'modules', 'node_modules'))) {
    writeFileSync(join(folder, 'main.js'), DOCS)
    return
  }
  writeFileSync(join(folder, 'main.js'), main(folder))
}
