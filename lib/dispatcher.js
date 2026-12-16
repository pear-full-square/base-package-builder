// A package's dispatcher and its test runner, written into the package's
// folder (generated, committed; package-assemble.js and
// package-bundle.js write them, the same from the same package):
//   main.js       the bundle's main, run(target, { args, flags, exec, dryRun,
//                 print, env }), two forms:
//                 protocol/action  a record of its handler mapping: the
//                   package's declared (handlers/<protocol>/<action>.json,
//                   each checked here, a malformed one refused, thrown) and
//                   the generated, bundle's (bundle/run, a run.js; bundle/deploy,
//                   always, reserved; bundle/test/<name>, /<set>, /modules[/<org>/
//                   <module>], the in-situ ones left out), each build true,
//                   runtime false; a declared handler loaded when called (its
//                   module's index.js, a literal path: bare-pack packs it),
//                   fn(exec, form): exec the caller's (else the command
//                   line's), wrapped, run(words) the bundle's own dispatch;
//                   a record declaring dryRun its handler's dry run.
//                   One output structure, { target, ok, message, attachments },
//                   refused: refused true (exit 2). HAICC_BUILD in the
//                   environment: a standalone run, a record run only if its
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
//                   / forms); imported, neither a record nor a / form:
//                   refused, the one structure (returned, never thrown)
//   test/run.js   a test set's command line: bare test/run.js [<set>], through
//                 main.js (bundle/test/<set>, HAICC_BUILD set; each unit its
//                 own process, bare <package> /test/..., its results read
//                 from brittle's summary)
// docs: haiccing/base-docs-package (test/README.md).
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, mkdirSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import lex from 'bare-module-lexer'

const ENTRIES = ['run', 'protocol', 'deploy']
const q = s => JSON.stringify(s)

// A record's fields, every one stated: its protocol and action, its handler
// (<org>/<module>/<function>), its input variant and output type (a name
// each until AVRO), its description, its flags: build (executed standalone,
// from the bundle on its own) and runtime (in the runtime's mapping).
const FIELDS = ['protocol', 'action', 'handler', 'input', 'output', 'description', 'build', 'runtime']
// Its optional fields, kept where stated: dryRun (true: its handler has a
// dry run, --dry-run passed on to it).
const OPTIONAL = ['dryRun']
const HANDLER = /^[a-z0-9-]+\/[a-z0-9-]+\/[A-Za-z_$][\w$]*$/
// The records every bundle has, generated: never declared.
const reserved = (protocol, action) => protocol === 'bundle' && (action === 'run' || action === 'deploy' || action === 'test' || action.startsWith('test/'))
// In situ: a unit whose name ends -in-situ, a set that names one, whatever
// else it names (through the sets it names too); no record (they need a
// running mrepo), reached by their / form.
const inSitu = name => name.endsWith('-in-situ')
// A set's names, all the way down: its own, and those of each set it
// names, each set once.
function namesOf (set, sets, seen = new Set()) {
  if (seen.has(set)) return []
  seen.add(set)
  return (sets[set] ?? []).flatMap(n => [n, ...namesOf(`/test/${n}`, sets, seen)])
}

// The .json files below a folder, as paths relative to it, in name order.
function jsonFiles (dir, at = '') {
  return readdirSync(join(dir, at)).sort().flatMap(n => {
    const p = at ? `${at}/${n}` : n
    return statSync(join(dir, p)).isDirectory() ? jsonFiles(dir, p) : n.endsWith('.json') ? [p] : []
  })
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

// The package's declared records, handlers/<protocol>/<action>.json, each
// checked: every field there, build and runtime booleans and not both
// false, dryRun a boolean where stated, its handler <org>/<module>/<function>, its file's path its
// protocol and action, not a generated one (bundle/run, bundle/deploy,
// bundle/test/...), its handler's module carried and exporting the
// function by its own name. moduleOf(<org>/<module>): the folder of a
// module the package carries, null when it carries none such (the
// package's modules/ by default; the root's, for an assembly checking
// before it writes). -> { records, problems }, a problem named by its file.
const carried = folder => m => existsSync(join(folder, 'modules', m)) ? join(folder, 'modules', m) : null
export function checkRecords (folder, moduleOf = carried(folder)) {
  const dir = join(folder, 'handlers')
  const records = []
  const problems = []
  if (!existsSync(dir)) return { records, problems }
  for (const p of jsonFiles(dir)) {
    const say = what => problems.push(`handlers/${p}: ${what}`)
    let r = null
    try { r = JSON.parse(readFileSync(join(dir, p), 'utf8')) } catch (err) { say(`not JSON, ${err.message}`); continue }
    const parts = p.slice(0, -'.json'.length).split('/')
    if (parts.length < 2) { say('not a record\'s place, handlers/<protocol>/<action>.json'); continue }
    const missing = FIELDS.filter(f => r?.[f] === undefined)
    if (missing.length) { say(`no ${missing.join(', ')}`); continue }
    const before = problems.length
    if (typeof r.build !== 'boolean' || typeof r.runtime !== 'boolean') say('build and runtime, each true or false')
    else if (!r.build && !r.runtime) say('both flags false: neither run standalone nor in the runtime')
    if (r.dryRun !== undefined && typeof r.dryRun !== 'boolean') say('dryRun, true or false where stated')
    if (r.protocol !== parts[0] || r.action !== parts.slice(1).join('/')) say(`its protocol and action, ${r.protocol}/${r.action}, not its file's`)
    if (reserved(parts[0], parts.slice(1).join('/'))) say(`${parts.join('/')}: reserved, a generated record`)
    if (typeof r.handler !== 'string' || !HANDLER.test(r.handler)) say(`its handler, ${r.handler}, not <org>/<module>/<function>`)
    else {
      const [org, mod, fn] = r.handler.split('/')
      const at = moduleOf(`${org}/${mod}`)
      if (!at) say(`its handler's module, ${org}/${mod}, not carried`)
      else if (!existsSync(join(at, 'index.js')) || !exportsOf(join(at, 'index.js')).has(fn)) say(`its handler, ${fn}, not exported by ${org}/${mod} by its own name`)
    }
    if (problems.length === before) records.push(Object.fromEntries([...FIELDS, ...OPTIONAL.filter(f => r[f] !== undefined)].map(f => [f, r[f]])))
  }
  return { records, problems }
}
// The refusal, a line naming each problem: what the tools say on standard
// error, exit 2, before they write anything (package-assemble.js,
// package-bundle.js).
export const refusedLine = problems => `the handler mapping refused: ${problems.join('; ')}`

// The declared records, as the package's modules/ holds them: a problem
// thrown (writeDispatcher writes nothing then; its programs checked first).
function declaredOf (folder) {
  const { records, problems } = checkRecords(folder)
  if (problems.length) throw new Error(refusedLine(problems))
  return records
}

// The mapping: each record by its protocol/action, the declared first, then
// the generated, bundle's, each build true, runtime false: bundle/run (a
// run.js), bundle/deploy (always: reserved), and a record each test unit
// and set but the in-situ ones (bundle/test/modules where it carries
// modules with tests).
function recordsOf (folder, entries, units, sets) {
  const records = {}
  for (const r of declaredOf(folder)) records[`${r.protocol}/${r.action}`] = r
  const made = (action, input, output, description) => ({ protocol: 'bundle', action, handler: null, input, output, description, build: true, runtime: false })
  if (entries.includes('run')) records['bundle/run'] = made('run', 'args', 'exit code', 'The package\'s program, its run.js: its arguments as given, its own output and exit code.')
  records['bundle/deploy'] = made('deploy', 'folder', 'deployed', 'The package unpacked into a folder by its deploy.js; reserved, refused without one.')
  for (const [s, tests] of Object.entries(sets)) if (!namesOf(s, sets).some(inSitu)) records[`bundle${s}`] = made(s.slice(1), 'none', 'report', `The test set ${s.slice('/test/'.length)}: ${tests.join(', ')}.`)
  if (Object.keys(units).some(u => u.startsWith('/test/modules/'))) records['bundle/test/modules'] = made('test/modules', 'none', 'report', 'Every carried module\'s own tests.')
  for (const u of Object.keys(units)) {
    if (inSitu(u)) continue
    records[`bundle${u}`] = made(u.slice(1), 'none', 'report', u.startsWith('/test/modules/') ? `The module ${u.slice('/test/modules/'.length)}: its own tests.` : `The test ${u.slice('/test/'.length)}.`)
  }
  return records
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
// carried module's unit tests (modules/<org>/<module>/test/*.test.js).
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
        const files = existsSync(t) ? readdirSync(t).filter(n => n.endsWith('.test.js')).sort() : []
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
  const records = recordsOf(folder, entries, units, sets)
  const declared = Object.entries(records).filter(([, r]) => r.handler)
  const L = []
  L.push(
    '// The package\'s dispatcher, its bundle\'s main (generated: base-package-builder\'s lib/dispatcher.js).',
    '// run(target, { args, flags, exec, dryRun, print, env }), two forms. protocol/action:',
    '// a record of its handler mapping (bundle/... and the package\'s declared',
    '// records), answering one structure, { target, ok, message, attachments },',
    '// a refusal with refused true; HAICC_BUILD in the environment, a standalone',
    '// run: a record run only if its build flag holds. /...: today\'s entries by',
    '// path, the aliases meanwhile, unchecked. Started as the program (bare',
    '// <package>.bundle [target] ..., or bare main.js from its folder): the',
    '// target (a record: its answer the last line, exit 0 ok, 1 not, 2 refused;',
    '// bundle/run and /run its program, the target taken off; a known path,',
    '// /deploy <folder> its unpacking; anything else, none among it, /run, every',
    '// argument run.js\'s, as before the handler mapping: the fallback).',
    '// A handler: fn(exec, form), exec.run(words) the bundle\'s own dispatch; a',
    '// record declaring dryRun its handler\'s dry run (--dry-run, form.dryRun).',
    '// Imported: nothing runs, no handler loaded. Docs:',
    '// haiccing/base-docs-package, test/README.md.',
    "import os from './modules/node_modules/bare-os/index.js'",
    "import { URL, fileURLToPath } from './modules/node_modules/bare-url/index.js'",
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
    '// The handler mapping, each record by its protocol/action: the package\'s',
    '// declared (handlers/<protocol>/<action>.json), then the generated (bundle/run,',
    '// bundle/deploy, bundle/test/...), each build true, runtime false.',
    'const RECORDS = {',
    ...Object.entries(records).map(([k, r]) => `  ${q(k)}: ${JSON.stringify(r)},`),
    '}',
    '// Each declared record\'s handler: its module loaded when it is called.',
    'const HANDLERS = {',
    ...declared.map(([k, r]) => `  ${q(k)}: () => import(${q(`./modules/${r.handler.split('/').slice(0, 2).join('/')}/index.js`)}),`),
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
    '// Every target in the / form: the entries, the sets, the modules, the units.',
    "const slashForms = () => [...Object.keys(ENTRIES), ...Object.keys(SETS), ...(Object.keys(UNITS).some(u => u.startsWith('/test/modules/')) ? ['/test/modules'] : []), ...Object.keys(UNITS)]",
    '',
    '// The protocol/action form: a target whose first level is a protocol the',
    '// mapping has (bundle always).',
    "const PROTOCOLS = [...new Set(['bundle', ...Object.values(RECORDS).map(r => r.protocol)])]",
    "const isRecord = target => typeof target === 'string' && target.includes('/') && PROTOCOLS.includes(target.slice(0, target.indexOf('/')))",
    '// The / form: a target by path.',
    "const isSlash = target => typeof target === 'string' && target.startsWith('/')",
    '// Imported, neither a record nor a / form (another protocol, an unknown',
    '// first argument, none): refused, the one structure, never thrown.',
    "const unknown = target => refusal(target || null, target ? `Refused: no such target, ${target}: neither a record nor a / form (a dry run of bundle/ lists them).` : 'Refused: no target, name a record or a / form (a dry run of bundle/ lists them).')",
    '',
    '// imported: a target in the protocol/action form answers the one structure',
    '// (a refusal returned, never thrown), one neither a record nor a / form',
    '// refused alike; a / form as before (an unknown one thrown); args and',
    '// flags a handler\'s, exec the',
    '// caller\'s (else the command line\'s), print a test\'s unit lines and a',
    '// deploy\'s steps (else standard error), env added to each unit\'s environment.',
    'export async function run (target = \'/run\', { args = [], flags = {}, exec = null, dryRun = false, print = null, env = null } = {}) {',
    '  if (isRecord(target)) return answerFor(target, { args, flags, exec, dryRun, print, env, imported: true })',
    '  if (!isSlash(target)) return unknown(target)',
    "  if (target === '/') {",
    '    if (dryRun) return slashForms()',
    "    throw new Error('/ is not run: name an entry (a dry run lists them)')",
    '  }',
    '  if (ENTRIES[target]) return dryRun ? [target] : ENTRIES[target]()',
    '  const units = expand(target)',
    "  if (!units) throw new Error(`no such entry: ${target}`)",
    '  if (dryRun) return units',
    '  return runUnits(target, units, { print, env })',
    '}',
    '',
    '// A standalone run: HAICC_BUILD in the environment (set, any value), read',
    '// at each run; a unit started inherits it.',
    "const standalone = () => os.hasEnv('HAICC_BUILD')",
    '// The one output structure; a refusal, the dispatcher\'s own, before anything runs.',
    'const answer = (target, ok, message, attachments = []) => ({ target, ok, message, attachments })',
    'const refusal = (target, message) => ({ target, ok: false, refused: true, message, attachments: [] })',
    '// A test record\'s target in the / form (bundle/test/x: /test/x), and a',
    '// unit\'s name in the form called (/test/x: bundle/test/x).',
    "const slashed = target => target.slice('bundle'.length)",
    'const called = unit => `bundle${unit}`',
    '',
    '// The levels, the most kept first: error and warn always.',
    "const LEVELS = ['error', 'warn', 'info', 'verbose', 'debug']",
    '// The command line\'s exec: log(level, event, line) and step(event, line, fn,',
    '// level = \'verbose\'), each entry a line on standard error: <level>',
    '// <protocol>.<action>.<event>: <line>, a step\'s',
    '// (<ms> ms) after it, its line said once its result is there (a function of',
    '// it), a step that throws logged, then thrown on; kept to the level given',
    '// (info by default; one of LEVELS, answerFor refusing another). Another',
    '// member refused, named.',
    "function execOf (protocol, action, level = 'info') {",
    '  const most = Math.max(LEVELS.indexOf(level), 1)',
    "  // console: the command line's exec, its entries on standard error",
    // console: the generated exec's entries on standard error, the command line's log
    '  const out = line => console.error(line)',
    '  const log = (lvl, event, line) => { if (LEVELS.indexOf(lvl) <= most) out(`${lvl} ${protocol}.${action}.${event}: ${line}`) }',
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
    "      throw new Error(`exec.${k}: not given here, a standalone run's exec has log, step and run only`)",
    '    }',
    '  })',
    '}',
    '',
    '// A request made inside another (exec.run): its exec the outer one\'s, its',
    '// entries under the outer target\'s protocol and action, its own target',
    '// inside the event (<protocol>.<action>.<target>.<event>); the rest the',
    '// outer exec\'s.',
    "// log: its entries the outer exec's, its target inside the event",
    // log: a nested request's entries the outer exec's, its target inside the event
    'const nested = (exec, target) => new Proxy({',
    '  log: (lvl, event, line) => exec.log(lvl, `${target}.${event}`, line),',
    '  step: (event, line, fn, lvl) => exec.step(`${target}.${event}`, line, fn, lvl)',
    '}, { get: (own, k) => k in own ? own[k] : exec[k] })',
    '// A handler\'s exec: the one given (the caller\'s, else the command line\'s),',
    '// wrapped, its members its own (log, step, kept), run(words) added: the',
    '// bundle\'s own dispatch of <protocol>/<action> <args> [--x=y], its words',
    '// as on the command line, a record only (a / form, a line: thrown); --log',
    '// refused, the level the outer exec\'s; the outer request\'s dryRun carried',
    '// into it (a record declaring dryRun given it, any other the record said,',
    '// nothing run); what it says returned, { message, attachments }, a',
    '// refusal or a failure thrown, its message the answer\'s.',
    "// log: its entries the given exec's, a request inside it through nested",
    // log: a handler's exec wrapped, its entries the given exec's
    'function withRun (exec, dryRun = false) {',
    '  const run = async words => {',
    "    if (!Array.isArray(words)) throw new Error('exec.run(words): its words an array, <protocol>/<action> [args] [--x=y]')",
    '    const [target, ...rest] = words',
    "    if (!isRecord(target)) throw new Error(`exec.run: ${target ?? 'no target'}, not a record: a request reaches a record only, <protocol>/<action>`)",
    "    if (rest.some(w => w === '--log' || w.startsWith('--log='))) throw new Error(`exec.run: ${target}, --log refused: a request inside another logs at the outer exec\\'s level`)",
    '    const p = parsed(rest)',
    '    const a = await answerFor(target, { ...p, dryRun: dryRun || p.dryRun, exec: nested(wrapped, target), imported: true })',
    '    if (!a.ok) throw new Error(a.message)',
    '    return { message: a.message, attachments: a.attachments }',
    '  }',
    "  const wrapped = new Proxy({}, { get: (none, k) => k === 'run' ? run : exec[k] })",
    '  return wrapped',
    '}',
    '',
    '// A target in the protocol/action form answered: refused (an unknown --log',
    '// level, bundle/ not a dry run, no such record, not build under HAICC_BUILD, bundle/deploy without',
    '// deploy.js or a folder, bundle/run imported), a dry run (the targets',
    '// attached: bundle/ every record, its flags, then the / forms; a test its',
    '// units; a record declaring dryRun its handler\'s; else the record), or',
    '// run: a test its units, each its own process',
    '// (its unit lines through print), its result attached as report, its names',
    '// in the form called; bundle/deploy the package unpacked (its steps through',
    '// print); a declared handler, fn(exec, form), exec wrapped (withRun), form',
    '// { protocol, action, uri, args, flags }, dryRun in it where its record',
    '// declares it (a dry run of such a record its handler\'s), its message and',
    '// attachments (a text: its message), a throw not ok, its message the error\'s.',
    "async function answerFor (target, { args = [], flags = {}, exec = null, dryRun = false, print = null, env = null, level = 'info', imported = false }) {",
    "  if (!LEVELS.includes(level)) return refusal(target, `Refused: --log=${level}, not a level: ${LEVELS.join(', ')}.`)",
    "  if (target === 'bundle/') {",
    "    if (!dryRun) return refusal(target, 'Refused: bundle/ is not run, name a record (a dry run lists them).')",
    '    const records = Object.entries(RECORDS).map(([t, r]) => ({ target: t, build: r.build, runtime: r.runtime }))',
    "    return answer(target, true, `Dry run: bundle/, ${records.length} records and the / forms, nothing run.`, [{ name: 'targets', type: 'targets', value: [...records, ...slashForms()] }])",
    '  }',
    '  const r = RECORDS[target]',
    '  if (!r) return refusal(target, `Refused: no such record, ${target} (a dry run of bundle/ lists them).`)',
    '  if (!r.build && standalone()) return refusal(target, `Refused: ${target} is not run standalone, its build flag false (HAICC_BUILD set).`)',
    "  if (target === 'bundle/deploy' && !ENTRIES['/deploy']) return refusal(target, 'Refused: bundle/deploy, no deploy.js: this package cannot unpack itself.')",
    "  // console: a test's unit lines, a deploy's steps, on standard error unless the caller takes them",
    // console: the generated main's unit lines and deploy steps on standard error, unless the caller takes them
    '  const out = print ?? (line => console.error(line))',
    "  if (target.startsWith('bundle/test/')) {",
    '    const units = expand(slashed(target))',
    "    const counted = `${units.length} ${units.length === 1 ? 'unit' : 'units'}`",
    "    if (dryRun) return answer(target, true, `Dry run: ${target}, ${counted}, nothing run.`, [{ name: 'targets', type: 'targets', value: units.map(called) }])",
    '    let result',
    '    try { result = await runUnits(slashed(target), units, { print: out, env, name: called }) } catch (err) {',
    "      // catch: its units not run (the instance not made, a unit not started): not ok, the error's text",
    '      return answer(target, false, `Failed: ${target}, ${err?.message ?? String(err)}`)',
    '    }',
    '    const report = { target, ok: result.ok, units: result.units.map(u => ({ ...u, unit: called(u.unit) })) }',
    '    const failed = report.units.filter(u => !u.ok)',
    "    const message = failed.length ? [`Failed: ${target}, ${failed.length} of ${counted}.`, ...failed.map(u => `${u.unit}: ${u.failures.map(failureLine).join('; ') || 'failed'}`)].join('\\n') : `Passed: ${target}, ${counted}.`",
    "    return answer(target, report.ok, message, [{ name: 'report', type: 'report', value: report }])",
    '  }',
    '  // a dry run: a record declaring dryRun its handler\'s, the others the record said',
    "  if (dryRun && !r.dryRun) return answer(target, true, `Dry run: ${target}, nothing run.`, [{ name: 'targets', type: 'targets', value: [r] }])",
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
    "    const fn = m[r.handler.slice(r.handler.lastIndexOf('/') + 1)]",
    "    const a = await fn(withRun(exec ?? execOf(r.protocol, r.action, level), dryRun), { protocol: r.protocol, action: r.action, uri: ['.'], args, flags, ...(r.dryRun ? { dryRun } : {}) })",
    "    return typeof a === 'string' ? answer(target, true, a) : answer(target, true, a?.message ?? '', a?.attachments ?? [])",
    '  } catch (err) {',
    "    // catch: what the handler threw, or its module failing to load: not ok, its message the answer's",
    '    return answer(target, false, err?.message ?? String(err))',
    '  }',
    '}',
    '',
    '// A record\'s arguments on the command line: --x=y a flag { x: \'y\' }, --x',
    '// { x: true }, the rest args; --dry-run and --log=<level> the dispatcher\'s.',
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
    "// A failure said in a line: its test, then each failed assert with its",
    "// values; died said.",
    "export const failureLine = f => typeof f === 'string' ? f : [f.test, ...(f.died ? ['(ended with no result: a throw or a timeout)'] : []), ...f.asserts.map(a => `${a.message}${a.actual !== null || a.expected !== null ? ` (actual ${a.actual ?? '-'}, expected ${a.expected ?? '-'})` : ''}`)].join(' | ')",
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
    "  else if (target === 'bundle/run' && RECORDS[target]) {",
    '    // the program: run.js sees no target, every other argument as given',
    '    Bare.argv.splice(2, 1)',
    "    await ENTRIES['/run']()",
    '  } else if (isRecord(target)) {',
    '    const r = await answerFor(target, parsed(Bare.argv.slice(3)))',
    "    // console: the answer, one line on standard output, last",
    // console: the generated main's output as the program: a record's answer, last on standard output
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

const RUNNER = [
  '// The package\'s test runner (generated: base-package-builder\'s lib/dispatcher.js; docs:',
  '// haiccing/base-docs-package, test/README.md). A test set, from this',
  '// point the whole lifecycle, through the package\'s dispatcher (main.js,',
  '// bundle/test/<set>, a standalone run: HAICC_BUILD set; each unit its own',
  '// process, its results read from brittle\'s summary).',
  '//   bare test/run.js [<set>]   a set (validate by default): each unit\'s lines',
  '//       on standard error, the answer last (one line, { target, ok, message,',
  '//       attachments }, the result its report), exit 0 passed, 1 failed, 2 refused',
  "import os from '../modules/node_modules/bare-os/index.js'",
  "import process from '../modules/node_modules/bare-process/index.js'",
  "import { run } from '../main.js'",
  '',
  "if (!os.hasEnv('HAICC_BUILD')) os.setEnv('HAICC_BUILD', '1')",
  "const set = process.argv.slice(2).find(a => !a.startsWith('-')) ?? 'validate'",
  'const r = await run(`bundle/test/${set}`)',
  // console: the runner's own output, the answer last
  'console.log(JSON.stringify(r))',
  'process.exit(r.refused ? 2 : r.ok ? 0 : 1)',
  ''
].join('\n')

// A package with nothing to dispatch: no entry point, no modules to run its
// tests with; its
// files read from its bundle (its READMEs, into an mrepo's help layer).
// No records: bundle/ (a dry run) answers none, any other bundle/... refused,
// imported and on the command line alike; imported, / (a dry run) none and
// any other / form thrown, as before, anything else refused; on the command
// line anything but bundle/... nothing, as before (no modules: Bare's own
// globals).
const DOCS = [
  '// A documentation package\'s main (generated: base-package-builder\'s lib/dispatcher.js): no',
  '// entry point, nothing to run, no records; its files are read from its bundle.',
  '// The protocol/action form answered as every bundle answers it, one structure,',
  '// { target, ok, message, attachments }: bundle/, a dry run, no records; any',
  '// other bundle/... refused (exit 2 on the command line). Imported: / a dry',
  '// run, none; another / form thrown; anything else refused. On the command',
  '// line, anything but bundle/...: nothing.',
  'export async function run (target = \'/run\', { dryRun = false } = {}) {',
  "  if (target === 'bundle/') return dryRun ? { target, ok: true, message: 'Dry run: bundle/, no records: a documentation package.', attachments: [{ name: 'targets', type: 'targets', value: [] }] } : { target, ok: false, refused: true, message: 'Refused: bundle/ is not run, name a record (a dry run lists them).', attachments: [] }",
  "  if (typeof target === 'string' && target.startsWith('bundle/')) return { target, ok: false, refused: true, message: `Refused: no such record, ${target} (a documentation package: no records).`, attachments: [] }",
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
  mkdirSync(join(folder, 'test'), { recursive: true })
  writeFileSync(join(folder, 'test', 'run.js'), RUNNER)
}
