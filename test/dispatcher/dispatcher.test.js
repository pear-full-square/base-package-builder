// The generated dispatcher (lib/dispatcher.js), on a stand-in package in a
// stand-in root (stand-in.js): its package.json, its modules assembled by
// package-assemble.js from that root (its own modules/node_modules: the
// dispatcher's imports and brittle's), a run.js that says it ran and what
// it was given, and a deploy.js written by each case (none: the reserved
// line); its main.js written again after each. Its handler mapping: a
// fixture module put among its modules (its handlers, a test of its own),
// its entries (handlers/mapping/mapping.json), tests of its own (one that fails,
// one in situ) and sets. Run from its folder (bare main.js,
// HAICC_BUILD only where a case sets it), imported (its main.js), and from
// its bundle (package-bundle.js into a sources folder of its own, the
// running platform its host). Its test run the one writer of its report
// (test-reports/<set>/), seen in the package's folder, and from the bundle
// in the folder HAICC_REPORT_FOLDER names. Removed after.
import test, { hook } from 'brittle'
import { mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync, existsSync, symlinkSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath, pathToFileURL } from 'bare-url'
import { spawn } from 'bare-subprocess'
import os from 'bare-os'
import { writeDispatcher, bundlePackage, render } from '../../index.js'
import { standIn, platform, put, standInExec } from '../stand-in.js'

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const { root: top } = standIn('dispatcher-')
const pkg = join(top, 'stand-in')

// A process run to its end: its exit code, its lines (standard output,
// standard error). HAICC_BUILD only when build is asked for; the
// report's variables only as given (told: HAICC_REPORT_FOLDER and
// HAICC_REPORT_CONTENT).
const REPORT_VARS = ['HAICC_BUILD', 'HAICC_REPORT_FOLDER', 'HAICC_REPORT_CONTENT']
function bare (args, cwd = top, { build = false, told = {} } = {}) {
  const env = Object.fromEntries(os.getEnvKeys().filter(k => !REPORT_VARS.includes(k)).map(k => [k, os.getEnv(k)]))
  if (build) env.HAICC_BUILD = '1'
  Object.assign(env, told)
  return new Promise(resolve => {
    const child = spawn(os.execPath(), args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    child.stdout.on('data', d => { out += d })
    child.stderr.on('data', d => { err += d })
    const lines = s => s.split('\n').filter(Boolean)
    child.on('close', code => resolve({ code, out: lines(out), err: lines(err) }))
  })
}
// The stand-in's main.js as the program; its answer, the last line.
const main = (args, opts) => bare([join(pkg, 'main.js'), ...args], top, opts)
const answerOf = r => JSON.parse(r.out.at(-1))

// The stand-in's deploy.js (null: none), its main.js written again.
function deployJs (src) {
  if (src === null) rmSync(join(pkg, 'deploy.js'), { force: true })
  else writeFileSync(join(pkg, 'deploy.js'), src)
  writeDispatcher(pkg)
}
// A deploy.js that says what it was given, a line on each output, and
// answers code.
const answering = code => `export function deploy ({ dir, from, bare, print, printError }) {
  print(JSON.stringify({ dir, from, bare }))
  printError('said on standard error')
  return ${JSON.stringify(code)}
}
`
const given = r => JSON.parse(r.out.find(l => l.startsWith('{')))
const ranRun = r => r.out.includes('run.js ran')
const runGot = r => JSON.parse(r.out[r.out.indexOf('run.js ran') + 1])

mkdirSync(pkg, { recursive: true })
writeFileSync(join(pkg, 'package.json'), JSON.stringify({ type: 'module', modules: [] }, null, 2) + '\n')
writeFileSync(join(pkg, 'run.js'), "console.log('run.js ran')\nconsole.log(JSON.stringify(Bare.argv.slice(2)))\n")
const assembled = await bare([join(mod, 'package-assemble.js'), pkg, `--root=${top}`], mod)

// The fixture, after the assembly (which replaces modules/): a module the
// stand-in carries, its handlers (each fn(exec, form)) and a test of its
// own; loading it counted, to see when it is loaded.
put(pkg, 'modules/fixture/handlers-mod/package.json', { name: 'handlers-mod', type: 'module', main: 'index.js' })
put(pkg, 'modules/fixture/handlers-mod/index.js', [
  'globalThis.handlersLoaded = (globalThis.handlersLoaded ?? 0) + 1',
  "export async function echo (exec, form) { exec.log('info', 'echoed', 'the form said'); return JSON.stringify(form) }",
  "export async function attaches (exec) { exec.log('info', 'attached', 'one'); return { message: 'Attached: one.', attachments: [{ name: 'one', type: 'number', value: 1 }] } }",
  "export async function throws (exec) { exec.log('info', 'throwing', 'about to'); throw new Error('the handler failed') }",
  "export async function other (exec) { return exec.find('/x') }",
  "export { more as renamed } from './more.js'",
  "export * from './more.js'",
  "export { plain } from './more.js'",
  "export async function stepfails (exec) { await exec.step('work', 'Working.', async () => { throw new Error('it broke') }) }",
  "export async function logs (exec) { const n = await exec.step('count', r => `${r} counted.`, () => 3); exec.log('info', 'done', `Done: ${n}.`); exec.log('debug', 'detail', 'a detail'); return `Counted ${n}.` }",
  "export async function careful (exec, { flags }) { exec.log('info', 'careful', flags['dry-run'] ? 'would write' : 'wrote'); return flags['dry-run'] ? 'Would write.' : 'Wrote.' }",
  ''
].join('\n'))
put(pkg, 'modules/fixture/handlers-mod/more.js', 'export const more = 1\nexport const starred = 2\nexport const plain = 3\n')
put(pkg, 'modules/fixture/handlers-mod/test/own/own.test.js', "import test from 'brittle'\ntest('the module\\'s own', (t) => { t.pass() })\n")
// Its tests in folders, any name: one named differently from its folder,
// found; one flat in test/ and one deeper, failing, not found.
put(pkg, 'modules/fixture/handlers-mod/test/other/named-differently.test.js', "import test from 'brittle'\ntest('named differently', (t) => { t.pass() })\n")
put(pkg, 'modules/fixture/handlers-mod/test/flat.test.js', "import test from 'brittle'\ntest('flat', (t) => { t.fail('flat in test/') })\n")
put(pkg, 'modules/fixture/handlers-mod/test/other/deeper/deeper.test.js', "import test from 'brittle'\ntest('deeper', (t) => { t.fail('deeper') })\n")
// Its mapping, handlers/mapping/mapping.json, keyed on <protocol>/<action> whole: a
// handler each, build true, runtime false; one named with a hyphen; and
// one for the runtime only, in a protocol of two segments.
const entry = (protocol, action, fn, flags = { build: true, runtime: false }) => ({ protocol, action, input: 'none', output: 'message', handler: `fixture/handlers-mod/${fn}`, ...flags })
const keyed = (...entries) => Object.fromEntries(entries.map(e => [`${e.protocol}/${e.action}`, e]))
const MAPPED = keyed(
  ...['echo', 'attaches', 'throws', 'other', 'logs', 'careful'].map(fn => entry('bundle', fn, fn)),
  entry('bundle', 'step-fails', 'stepfails'),
  entry('fix/deep', 'runtime-only', 'echo', { build: false, runtime: true })
)
// The mapping written: the fixture's, with more entries (or in its place,
// a value given whole).
const mapping = (extra = {}) => put(pkg, 'handlers/mapping/mapping.json', typeof extra === 'string' ? extra : { ...MAPPED, ...extra })
mapping()
// Its tests: one that passes, one that fails, one in situ; its sets. Each
// takes brittle from the package's modules/node_modules, by path.
const brittle = ['..', '..', 'modules', 'node_modules', 'brittle', 'index.js'].join('/')
const unit = assert => `import test from '${brittle}'\ntest('its own', (t) => { ${assert} })\n`
put(pkg, 'test/own/run.js', unit('t.pass()'))
put(pkg, 'test/broken/run.js', unit("t.fail('it fails')"))
put(pkg, 'test/thing-in-situ/run.js', unit('t.pass()'))
put(pkg, 'test/full.json', { description: 'every test', tests: ['own', 'modules'] })
put(pkg, 'test/bad.json', { description: 'one fails', tests: ['own', 'broken'] })
put(pkg, 'test/situ.json', { description: 'in situ', tests: ['own', 'thing-in-situ'] })
put(pkg, 'test/outer.json', { description: 'a set naming the in-situ set', tests: ['own', 'situ'] })
// Its failures other than a failing test: a test that throws, a unit where
// no test runs; a set each.
put(pkg, 'test/thrower/run.js', `import test from '${brittle}'\ntest('it throws', () => { throw new Error('it threw') })\n`)
put(pkg, 'test/empty/run.js', '// no test here\n')
put(pkg, 'test/thrown.json', { description: 'a test throws', tests: ['own', 'thrower'] })
put(pkg, 'test/nothing.json', { description: 'no test runs', tests: ['empty'] })
writeDispatcher(pkg)

test('the stand-in assembled: its own modules, its dispatcher', (t) => {
  t.is(assembled.code, 0, 'package-assemble.js: exit 0')
  t.ok(existsSync(join(pkg, 'modules', 'node_modules', 'bare-os')), 'its modules/node_modules: the dispatcher\'s imports')
  t.ok(existsSync(join(pkg, 'main.js')), 'its main.js')
})

test('its path: the mapping read from handlers/mapping/mapping.json, main.js the one file written', (t) => {
  const listed = readFileSync(join(pkg, 'main.js'), 'utf8')
  t.ok(listed.includes('"bundle/echo"') && listed.includes('"fix/deep/runtime-only"'), 'the entries of handlers/mapping/mapping.json')
  t.absent(existsSync(join(pkg, 'test', 'run.js')), 'test/run.js not written: the builder\'s fixed runner, not generated')
  put(pkg, 'handlers/mapping.json', { 'bundle/old': entry('bundle', 'old', 'echo') })
  writeDispatcher(pkg)
  t.absent(readFileSync(join(pkg, 'main.js'), 'utf8').includes('"bundle/old"'), 'handlers/mapping.json, the old place: not read')
  rmSync(join(pkg, 'handlers', 'mapping.json'))
  writeDispatcher(pkg)
  t.is(readFileSync(join(pkg, 'main.js'), 'utf8'), listed, 'written again, the same')
})

test('deploy.js answering 0: exit 0, its lines passed through, the folder made absolute, from the package\'s folder', async (t) => {
  deployJs(answering(0))
  const r = await bare([join(pkg, 'main.js'), '/deploy', 'into'])
  t.is(r.code, 0, 'exit 0')
  t.alike(given(r), { dir: join(top, 'into'), from: pkg, bare: os.execPath() }, 'dir: the folder given, absolute; from: the package\'s folder, no trailing /; bare: the Bare running')
  t.alike(r.err, ['said on standard error'], 'printError: a line of standard error')
  t.absent(ranRun(r), 'run.js not run')
})

test('deploy.js answering 1, or anything else but 0: exit 1', async (t) => {
  for (const code of [1, 5, 'done']) {
    deployJs(answering(code))
    const r = await bare([join(pkg, 'main.js'), '/deploy', top])
    t.is(r.code, 1, `${JSON.stringify(code)}: exit 1`)
    t.is(given(r).dir, top, `${JSON.stringify(code)}: its deploy called`)
  }
})

test('deploy.js throwing, or with no deploy export: its message the last line on standard error, exit 1', async (t) => {
  deployJs("export async function deploy ({ print }) {\n  print('a step')\n  throw new Error('the stand-in could not unpack itself')\n}\n")
  let r = await bare([join(pkg, 'main.js'), '/deploy', top])
  t.is(r.code, 1, 'throwing: exit 1')
  t.alike(r.out, ['a step'], 'its lines before it passed through')
  t.is(r.err.at(-1), 'the stand-in could not unpack itself', 'its message, last on standard error')
  deployJs('export const other = 1\n')
  r = await bare([join(pkg, 'main.js'), '/deploy', top])
  t.is(r.code, 1, 'no deploy export: exit 1')
  t.ok(r.err.at(-1).includes('no deploy export'), 'said, last on standard error')
})

test('no deploy.js: /deploy reserved, the line on standard error, exit 1, never handed to /run, --dry-run too', async (t) => {
  deployJs(null)
  for (const args of [['/deploy', top], ['/deploy'], ['/deploy', '--dry-run']]) {
    const r = await bare([join(pkg, 'main.js'), ...args])
    t.is(r.code, 1, `${args.join(' ')}: exit 1`)
    t.alike(r.err, ['no deploy entry: this package cannot unpack itself'], `${args.join(' ')}: the reserved line`)
    t.absent(ranRun(r), `${args.join(' ')}: run.js not run`)
  }
})

test('no folder given: the usage on standard error, exit 1; --dry-run with deploy.js, as before', async (t) => {
  deployJs(answering(0))
  let r = await bare([join(pkg, 'main.js'), '/deploy'])
  t.is(r.code, 1, 'exit 1')
  t.alike(r.err, ['usage: /deploy <folder>'], 'the usage')
  t.absent(r.out.length, 'its deploy not called')
  r = await bare([join(pkg, 'main.js'), '/deploy', '--dry-run'])
  t.is(r.code, 0, 'a dry run: exit 0')
  t.alike(r.out, ['["/deploy"]'], 'a dry run: the entry, nothing deployed')
})

test('the mapping: the entries of mapping.json and the generated ones, each its build and runtime; bundle/ a dry run, the / forms after; not a dry run, refused', async (t) => {
  let r = await main(['bundle/', '--dry-run'])
  t.is(r.code, 0, 'exit 0')
  const a = answerOf(r)
  t.alike([a.target, a.ok, a.attachments.map(x => [x.name, x.type])], ['bundle/', true, [['targets', 'targets']]], 'the one structure, the list attached as targets')
  const value = a.attachments[0].value
  const listed = Object.fromEntries(value.filter(v => typeof v === 'object').map(v => [v.target, [v.build, v.runtime]]))
  t.alike(listed['bundle/echo'], [true, false], 'an entry of mapping.json, its flags')
  t.alike(listed['bundle/step-fails'], [true, false], 'one named with a hyphen, by its key')
  t.alike(listed['fix/deep/runtime-only'], [false, true], 'one for the runtime only, its protocol two segments, its flags')
  for (const g of ['bundle/run', 'bundle/deploy', 'bundle/test']) t.alike(listed[g], [true, false], `generated: ${g}, build, not runtime`)
  t.absent(Object.keys(listed).some(k => k.startsWith('bundle/test/')), 'no entry a test unit: bundle/test takes the unit')
  const forms = value.filter(v => typeof v === 'string')
  t.ok(['/run', '/deploy', '/test/own', '/test/thing-in-situ', '/test/situ', '/test/modules'].every(f => forms.includes(f)), 'then the / forms, the in-situ ones among them')
  t.is(value.findIndex(v => typeof v === 'string'), Object.keys(listed).length, 'the entries first')
  r = await main(['bundle/'])
  t.is(r.code, 2, 'bundle/ not a dry run: exit 2')
  t.ok(answerOf(r).refused, 'refused')
})

test('in situ: no entry for a unit whose name ends -in-situ, nor for a set that names one, through the sets it names too; their / forms run', async (t) => {
  for (const name of ['thing-in-situ', 'situ', 'outer']) {
    const r = await main(['bundle/test', name, '--dry-run'])
    t.is(r.code, 2, `bundle/test ${name}: exit 2`)
    t.ok(answerOf(r).message.includes('no such unit'), `bundle/test ${name}: no such unit`)
  }
  const r = await main(['/test/situ'])
  t.is(r.code, 0, '/test/situ: run, exit 0')
  t.alike(answerOf(r).units.map(u => u.unit), ['/test/own', '/test/thing-in-situ'], 'its units, as today')
})

test('checked when written: a malformed entry refused, named, nothing written', async (t) => {
  const before = readFileSync(join(pkg, 'main.js'), 'utf8')
  const good = entry('bundle', 'bad', 'echo')
  const drop = f => { const e = { ...good }; delete e[f]; return e }
  const cases = [
    [{ 'bundle/bad': drop('input') }, /handlers\/mapping\/mapping\.json, bundle\/bad: no input/, 'a field missing'],
    [{ 'bundle/bad': { ...good, dryRun: true } }, /bundle\/bad: dryRun: not an entry's field/, 'another field, a flag: not in the mapping'],
    [{ 'bundle/bad': { ...good, build: 'yes' } }, /build and runtime, each true or false/, 'a flag not a boolean'],
    [{ 'bundle/bad': { ...good, build: false, runtime: false } }, /both flags false/, 'both flags false'],
    [{ 'bundle/bad': { ...good, handler: 'echo' } }, /not <org>\/<module>\/<function>/, 'its handler not <org>/<module>/<function>'],
    [{ 'bundle/bad/x': { ...good, action: 'bad/x' } }, /its action, bad\/x, not one name/, 'its action not one name'],
    [{ 'Fix//bad': { ...good, protocol: 'Fix/' } }, /its protocol, Fix\/, not a path of names/, 'its protocol not a path'],
    [{ 'bundle/bad': { ...good, action: 'other-name' } }, /bundle\/other-name, not its key/, 'its action not its key\'s'],
    [{ 'fix/bad': good }, /fix\/bad: its protocol and action, bundle\/bad, not its key/, 'its protocol not its key\'s'],
    [{ 'bundle/run': { ...good, action: 'run' } }, /bundle\/run: reserved/, 'bundle/run reserved'],
    [{ 'bundle/deploy': { ...good, action: 'deploy' } }, /bundle\/deploy: reserved/, 'bundle/deploy reserved, whatever the package has'],
    [{ 'bundle/test': { ...good, action: 'test' } }, /bundle\/test: reserved/, 'bundle/test reserved'],
    [{ 'bundle/bad': { ...good, handler: 'fixture/nope/echo' } }, /fixture\/nope, not carried/, 'its module not carried'],
    [{ 'bundle/bad': { ...good, handler: 'fixture/handlers-mod/missing' } }, /missing, not exported by fixture\/handlers-mod by its own name/, 'its function not exported'],
    [{ 'bundle/bad': { ...good, handler: 'fixture/handlers-mod/renamed' } }, /renamed, not exported by fixture\/handlers-mod by its own name/, 'a re-export renamed, export { a as b } from: not counted'],
    [{ 'bundle/bad': { ...good, handler: 'fixture/handlers-mod/starred' } }, /starred, not exported by fixture\/handlers-mod by its own name/, 'a re-export of everything, export * from: not counted'],
    [{ 'bundle/bad': 'echo' }, /bundle\/bad: not an entry/, 'not an entry'],
    ['{ not json', /handlers\/mapping\/mapping\.json: not JSON/, 'not JSON'],
    ['[]', /handlers\/mapping\/mapping\.json: not an object of entries/, 'not an object of entries']
  ]
  for (const [extra, said, what] of cases) {
    mapping(extra)
    await t.exception(() => writeDispatcher(pkg), said, `${what}: refused, named`)
  }
  mapping()
  t.is(readFileSync(join(pkg, 'main.js'), 'utf8'), before, 'main.js not written')
  mapping({ 'bundle/plain': entry('bundle', 'plain', 'plain') })
  t.execution(() => writeDispatcher(pkg), 'a re-export by its own name, export { a } from: counted')
  mapping()
  writeDispatcher(pkg)
  t.is(readFileSync(join(pkg, 'main.js'), 'utf8'), before, 'the mapping as it was: written again, the same')
})

test('a malformed entry refused by bundling and assembly alike: a line on standard error naming it, exit 2, nothing written', async (t) => {
  const before = readFileSync(join(pkg, 'main.js'), 'utf8')
  mapping({ 'bundle/bad': { protocol: 'bundle', action: 'bad' } })
  const out = join(top, 'refused-sources')
  let r = await bare([join(mod, 'package-bundle.js'), pkg, `--out=${out}`, `--root=${top}`, `--hosts=${platform}`], mod)
  t.is(r.code, 2, 'package-bundle.js: exit 2')
  t.alike(r.out, [], 'nothing printed')
  t.is(r.err.length, 1, 'one line on standard error')
  t.ok(r.err[0].startsWith('the handler mapping refused: handlers/mapping/mapping.json, bundle/bad: no input, output, handler, build, runtime'), 'the entry, what is wrong')
  t.absent(existsSync(out), 'no bundle written')
  mapping()
  r = await bare([join(mod, 'package-assemble.js'), pkg, `--root=${top}`], mod)
  t.is(r.code, 2, 'package-assemble.js, its mapping naming a module the root does not have: exit 2')
  t.is(r.err.length, 1, 'one line on standard error')
  t.ok(r.err[0].includes('handlers/mapping/mapping.json, bundle/echo: its handler\'s module, fixture/handlers-mod, not carried'), 'checked against what it would carry, named')
  t.ok(existsSync(join(pkg, 'modules', 'fixture', 'handlers-mod', 'index.js')) && existsSync(join(pkg, 'modules', 'node_modules', 'bare-os')), 'modules/ untouched')
  t.is(readFileSync(join(pkg, 'main.js'), 'utf8'), before, 'main.js not written')
})

test('HAICC_BUILD set: an entry whose build flag is false refused, named, exit 2; without it, run; a / form unchecked', async (t) => {
  let r = await main(['fix/deep/runtime-only'], { build: true })
  t.is(r.code, 2, 'HAICC_BUILD set: exit 2')
  const a = answerOf(r)
  t.alike([a.target, a.ok, a.refused], ['fix/deep/runtime-only', false, true], 'refused')
  t.ok(a.message.includes('build flag false'), 'named: its build flag')
  r = await main(['fix/deep/runtime-only'])
  t.is(r.code, 0, 'without HAICC_BUILD: run, exit 0')
  t.alike(JSON.parse(answerOf(r).message), { protocol: 'fix/deep', action: 'runtime-only', uri: ['.'], args: [], flags: {} }, 'its handler called, its protocol and action as mapped')
  r = await main(['bundle/echo'], { build: true })
  t.is(r.code, 0, 'a build entry, HAICC_BUILD set: run')
  r = await main(['/test/full'], { build: true })
  t.is(r.code, 0, 'a / form, HAICC_BUILD set: exit 0')
  t.alike(Object.keys(answerOf(r)), ['target', 'ok', 'units'], 'today\'s answer, unchecked')
})

test('no such entry: refused, exit 2, its protocol the mapping\'s; one line, nothing on standard error', async (t) => {
  for (const target of ['bundle/nope', 'fix/deep/nope', 'bundle/test/own']) {
    const r = await main([target])
    t.is(r.code, 2, `${target}: exit 2`)
    t.is(r.out.length, 1, `${target}: one line`)
    t.alike(r.err, [], `${target}: nothing on standard error`)
    const a = answerOf(r)
    t.alike([a.target, a.ok, a.refused, a.attachments], [target, false, true, []], `${target}: the structure, refused`)
    t.ok(a.message.startsWith('Refused: no such entry'), `${target}: why`)
  }
})

test('the fallback, as before the handler mapping: anything else, none among it, /run, every argument run.js\'s; an entry\'s form with no entry refused; bundle/run and /run given no target', async (t) => {
  const cases = [
    [[join(top, 'a-dir')], 'a folder\'s absolute path'],
    [['/nope', 'x'], 'a / form it does not have'],
    [['start', '--work=x'], 'start --work=x'],
    [['--work=w', '--sources=s'], 'flags first'],
    [['--help'], '--help'],
    [['other/x'], 'a protocol the mapping has not'],
    [['fix/x'], 'a protocol the mapping has not, the first segment of one it has'],
    [[], 'no argument']
  ]
  for (const [args, what] of cases) {
    const r = await main(args)
    t.is(r.code, 0, `${what}: exit 0`)
    t.alike(runGot(r), args, `${what}: run.js ran, every argument its`)
  }
  let r = await main(['bundle/nope'])
  t.alike([r.code, answerOf(r).refused], [2, true], 'an entry\'s form, no such entry: refused, exit 2')
  t.absent(ranRun(r), 'run.js not run')
  r = await main(['bundle/run', 'a', '--dry-run', '--log=debug'], { build: true })
  t.alike(runGot(r), ['a', '--dry-run', '--log=debug'], 'bundle/run: no target, every other argument as given')
  r = await main(['/run', 'a'])
  t.alike(runGot(r), ['a'], '/run: no target')
})

test('a handler: called with its form, flags and args; the command line\'s exec, its entries on standard error', async (t) => {
  let r = await main(['bundle/echo', 'x', '--k=v', '--b', 'y', '--log=info'])
  t.is(r.code, 0, 'exit 0')
  t.is(r.out.length, 1, 'one line on standard output')
  t.alike(JSON.parse(answerOf(r).message), { protocol: 'bundle', action: 'echo', uri: ['.'], args: ['x', 'y'], flags: { k: 'v', b: true } }, '--x=y a flag, --x true, the rest args; --log the dispatcher\'s')
  t.alike(r.err, ['info bundle.echo.echoed: the form said'], 'its entry, under its protocol and action')
  r = await main(['fix/deep/runtime-only'])
  t.alike(r.err, ['info fix.deep.runtimeOnly.echoed: the form said'], 'its event in JS style: dotted, camelCase')
})

test('the command line\'s exec: kept to --log, info by default, a step its time, a step that throws logged, an unknown level refused, the levels named; another member refused, named', async (t) => {
  let r = await main(['bundle/logs'])
  t.alike(r.err, ['info bundle.logs.done: Done: 3.'], 'info by default')
  t.is(answerOf(r).message, 'Counted 3.', 'its message')
  r = await main(['bundle/logs', '--log=verbose'])
  t.is(r.err.length, 2, '--log=verbose: its step too, not debug')
  t.ok(/^verbose bundle\.logs\.count: 3 counted\. \(\d+ ms\)$/.test(r.err[0]), 'a step: its line of its result, its time after it')
  r = await main(['bundle/logs', '--log=debug'])
  t.is(r.err.at(-1), 'debug bundle.logs.detail: a detail', '--log=debug: everything')
  r = await main(['bundle/logs', '--log=loud'])
  t.is(r.code, 2, 'an unknown level: exit 2')
  t.alike([answerOf(r).refused, answerOf(r).message], [true, 'Refused: --log=loud, not a level: error, warn, info, verbose, debug.'], 'refused, the levels named')
  t.alike(r.err, [], 'nothing run')
  r = await main(['bundle/step-fails', '--log=verbose'])
  t.is(r.code, 1, 'a step that throws: exit 1')
  t.ok(/^verbose bundle\.stepFails\.work: Working: failed, it broke \(\d+ ms\)$/.test(r.err[0]), 'logged, its line\'s period off before ": failed"')
  r = await main(['bundle/other'])
  t.is(r.code, 1, 'another member: exit 1')
  t.ok(answerOf(r).message.startsWith('exec.find: not given here'), 'refused, named')
})

test('the one output structure: a message and its attachments; a throw not ok, exit 1, its message the error\'s; a dry run the entry', async (t) => {
  let r = await main(['bundle/attaches'])
  t.is(r.code, 0, 'exit 0')
  t.alike(answerOf(r), { target: 'bundle/attaches', ok: true, message: 'Attached: one.', attachments: [{ name: 'one', type: 'number', value: 1 }] }, 'its message and attachments')
  r = await main(['bundle/throws'])
  t.is(r.code, 1, 'a throw: exit 1')
  t.alike(answerOf(r), { target: 'bundle/throws', ok: false, message: 'the handler failed', attachments: [] }, 'not ok, its message the error\'s')
  t.alike(r.err, ['info bundle.throws.throwing: about to'], 'what it logged before')
  deployJs(answering(0))
  r = await main(['bundle/deploy', 'into', '--dry-run'])
  t.is(r.code, 0, 'a dry run: exit 0')
  t.alike(answerOf(r).attachments, [{ name: 'targets', type: 'targets', value: [{ protocol: 'bundle', action: 'deploy', input: 'folder', output: 'deployed', handler: null, build: true, runtime: false }] }], 'a generated entry: the entry itself, nothing run')
  t.alike(r.err, [], 'nothing logged')
})

test('a test entry: its units each its own process, their lines on standard error, its report attached, its names in the form called', async (t) => {
  let r = await main(['bundle/test', 'bad'], { build: true })
  t.is(r.code, 1, 'a unit failed: exit 1')
  t.is(r.out.length, 1, 'one line on standard output')
  const a = answerOf(r)
  t.is(a.target, 'bundle/test', 'its target the entry')
  t.ok(a.message.startsWith('Failed: bundle/test bad, 1 of 2 units.'), 'its message, the outcome first')
  t.ok(a.message.includes('bundle/test broken: its own'), 'what failed')
  t.alike(a.attachments.map(x => [x.name, x.type]), [['report', 'report']], 'its report attached')
  const report = a.attachments[0].value
  t.alike([report.target, report.ok, report.units.map(u => [u.unit, u.ok])], ['bundle/test bad', false, [['bundle/test own', true], ['bundle/test broken', false]]], 'its names in the form called')
  t.ok(r.err.includes('# bundle/test own') && r.err.includes('# bundle/test broken'), 'each unit\'s heading on standard error')
  t.ok(r.err.some(l => l.startsWith('# tests = ')), 'brittle\'s lines on standard error')
  r = await main(['bundle/test', 'full'])
  t.is(r.code, 0, 'passed: exit 0')
  t.is(answerOf(r).message, 'Passed: bundle/test full, 2 units.', 'its message')
  r = await main(['bundle/test', 'full', '--dry-run'])
  t.alike(answerOf(r).attachments[0].value, ['bundle/test own', 'bundle/test modules/fixture/handlers-mod'], 'a dry run: its units, nothing run')
  r = await main(['bundle/test', 'modules/fixture/handlers-mod'])
  t.alike([r.code, answerOf(r).message], [0, 'Passed: bundle/test modules/fixture/handlers-mod, 1 unit.'], 'one module alone')
  t.alike(answerOf(r).attachments[0].value.units[0].tests, { passed: 2, total: 2 }, 'its tests in folders, one named differently from its folder; flat and deeper ones not')
  r = await main(['bundle/test'])
  t.alike([r.code, answerOf(r).refused], [2, true], 'no unit: refused, exit 2')
  t.ok(answerOf(r).message.includes('own'), 'the units it takes named')
  r = await main(['bundle/test', 'nope'])
  t.alike([r.code, answerOf(r).message.startsWith('Refused: bundle/test nope, no such unit')], [2, true], 'no such unit: refused')
  r = await main(['/test/full'])
  t.alike(answerOf(r).units.map(u => u.unit), ['/test/own', '/test/modules/fixture/handlers-mod'], 'through the alias: its names as today')
})

// A set's report in a folder: its data, null when none; its text.
const reportsIn = folder => existsSync(join(folder, 'test-reports')) ? readdirSync(join(folder, 'test-reports')).sort() : []
const dataOf = (folder, set) => existsSync(join(folder, 'test-reports', set, `${set}.json`)) ? JSON.parse(readFileSync(join(folder, 'test-reports', set, `${set}.json`), 'utf8')) : null
const textOf = (folder, set) => existsSync(join(folder, 'test-reports', set, `${set}.md`)) ? readFileSync(join(folder, 'test-reports', set, `${set}.md`), 'utf8') : null
// The package's test reports emptied, as development keeps them.
const emptied = () => rmSync(join(pkg, 'test-reports'), { recursive: true, force: true })

test('its test run the one writer, from the package: a failing set writes test-reports/<set>/<set>.json and <set>.md, without content, <set>.md render of <set>.json; the units nothing', async (t) => {
  emptied()
  const r = await main(['bundle/test', 'bad'], { build: true })
  t.is(r.code, 1, 'a unit failed: exit 1')
  const data = dataOf(pkg, 'bad')
  t.ok(data, 'test-reports/bad/bad.json written')
  t.alike([data?.set, data?.ok, data?.units?.map(u => u.ok)], ['bad', false, [true, false]], 'its set, not passed, each unit')
  t.is(data?.content, undefined, 'a development report: no content')
  t.is(textOf(pkg, 'bad'), data && render(data), 'test-reports/bad/bad.md: render of bad.json')
  t.alike(reportsIn(pkg), ['bad'], 'the units, each its own process: nothing written')
  emptied()
  await main(['/test/bad'])
  t.is(dataOf(pkg, 'bad')?.ok, false, '/test/bad, a set by its / form: written alike')
  t.alike(reportsIn(pkg), ['bad'], 'its units: nothing written')
})

test('its set\'s report cleared first: test-reports/<set>/ removed before the run', async (t) => {
  emptied()
  put(pkg, 'test-reports/bad/older.md', 'an older report\n')
  await main(['bundle/test', 'bad'])
  t.absent(existsSync(join(pkg, 'test-reports', 'bad', 'older.md')), 'what was there before: removed')
  t.ok(dataOf(pkg, 'bad'), 'its report written')
})

test('a passing set from the package: nothing written, its report there before removed', async (t) => {
  emptied()
  put(pkg, 'test-reports/full/full.json', { set: 'full', ok: false, units: [] })
  put(pkg, 'test-reports/full/full.md', 'an older report\n')
  const r = await main(['bundle/test', 'full'])
  t.is(r.code, 0, 'passed: exit 0')
  t.absent(existsSync(join(pkg, 'test-reports', 'full')), 'test-reports/full/ removed')
  t.alike(reportsIn(pkg), [], 'nothing written')
})

test('every failure reported: a thrown error, a unit where no test ran, a refused set', async (t) => {
  emptied()
  let r = await main(['bundle/test', 'thrown'])
  t.is(r.code, 1, 'a thrown error: exit 1')
  let data = dataOf(pkg, 'thrown')
  t.alike([data?.ok, data?.units?.map(u => u.ok)], [false, [true, false]], 'a thrown error: written, a failure')
  t.ok(data?.units?.[1]?.failures?.length, 'a thrown error: its failure in the report')
  r = await main(['bundle/test', 'nothing'])
  t.is(r.code, 1, 'no test ran: exit 1')
  data = dataOf(pkg, 'nothing')
  t.alike([data?.ok, data?.units?.map(u => u.ok)], [false, [false]], 'no test ran: written, a failure')
  t.ok(data?.units?.[0]?.failures?.length, 'no test ran: its failure in the report')
  r = await main(['bundle/test', 'nope'])
  t.is(r.code, 2, 'a refused set: exit 2')
  data = dataOf(pkg, 'nope')
  t.is(data?.ok, false, 'a refused set: test-reports/nope/nope.json written, ok false')
  t.is(textOf(pkg, 'nope'), data && render(data), 'a refused set: nope.md render of nope.json')
  t.alike(reportsIn(pkg), ['nope', 'nothing', 'thrown'], 'the sets\' reports, no unit\'s')
})

test('a single unit alone: bundle/test <unit> writes test-reports/<unit>/; /test/<name>, a unit\'s own path, nothing', async (t) => {
  emptied()
  let r = await main(['bundle/test', 'broken'])
  t.is(r.code, 1, 'bundle/test broken: exit 1')
  t.alike([dataOf(pkg, 'broken')?.set, dataOf(pkg, 'broken')?.ok], ['broken', false], 'bundle/test broken: test-reports/broken/broken.json')
  t.ok(textOf(pkg, 'broken'), 'and broken.md')
  emptied()
  r = await main(['/test/broken'])
  t.not(r.code, 0, '/test/broken: failed')
  t.alike(reportsIn(pkg), [], '/test/broken: nothing written')
})

test('from the bundle: told HAICC_REPORT_FOLDER and HAICC_REPORT_CONTENT, a report always, with that content, its set\'s report cleared first; not told, nothing written, its report in its answer', async (t) => {
  emptied()
  const entry = await bundlePackage({ folder: pkg, out: join(top, 'report-sources'), root: top, hosts: [platform] })
  const file = join(top, 'report-sources', entry.file)
  const told = join(top, 'told')
  mkdirSync(told, { recursive: true })
  const env = { HAICC_REPORT_FOLDER: told, HAICC_REPORT_CONTENT: entry.content }
  put(told, 'test-reports/full/older.md', 'an older report\n')
  let r = await bare([file, 'bundle/test', 'full'], top, { build: true, told: env })
  t.is(r.code, 0, 'passed: exit 0')
  t.absent(existsSync(join(told, 'test-reports', 'full', 'older.md')), 'its set\'s report cleared first: what was there before in the folder told removed')
  let data = dataOf(told, 'full')
  t.alike([data?.set, data?.ok, data?.content], ['full', true, entry.content], 'passed: test-reports/full/full.json written in the folder told, with the content told')
  t.is(textOf(told, 'full'), data && render(data), 'full.md: render of full.json')
  r = await bare([file, 'bundle/test', 'bad'], top, { build: true, told: env })
  t.is(r.code, 1, 'failed: exit 1')
  data = dataOf(told, 'bad')
  t.alike([data?.set, data?.ok, data?.content], ['bad', false, entry.content], 'failed: test-reports/bad/bad.json written, with the content told')
  t.alike(reportsIn(told), ['bad', 'full'], 'the sets\' reports, no unit\'s')
  const untold = join(top, 'untold')
  mkdirSync(untold, { recursive: true })
  r = await bare([file, 'bundle/test', 'bad'], untold, { build: true })
  t.is(r.code, 1, 'not told, failed: exit 1')
  t.is(answerOf(r).attachments[0]?.value?.ok, false, 'not told: its report in its answer')
  t.alike([reportsIn(untold), reportsIn(pkg)], [[], []], 'not told: nothing written, where it runs nor in the package')
})

test('bundle/deploy: the structure last, its steps on standard error; refused without deploy.js or a folder', async (t) => {
  deployJs(answering(0))
  let r = await main(['bundle/deploy', 'into'])
  t.is(r.code, 0, 'exit 0')
  t.alike(r.out.length, 1, 'only the structure on standard output')
  t.alike(answerOf(r), { target: 'bundle/deploy', ok: true, message: `Deployed: the package unpacked into ${join(top, 'into')}.`, attachments: [] }, 'what it deployed where')
  t.alike(JSON.parse(r.err[0]), { dir: join(top, 'into'), from: pkg, bare: os.execPath() }, 'its print on standard error')
  t.is(r.err[1], 'said on standard error', 'its printError on standard error')
  deployJs(answering(1))
  r = await main(['bundle/deploy', 'into'])
  t.is(r.code, 1, 'answering 1: exit 1')
  t.is(answerOf(r).ok, false, 'not ok')
  r = await main(['bundle/deploy'])
  t.is(r.code, 2, 'no folder: exit 2')
  t.ok(answerOf(r).refused, 'refused')
  deployJs(null)
  r = await main(['bundle/deploy', 'into'])
  t.is(r.code, 2, 'no deploy.js: exit 2')
  t.ok(answerOf(r).message.includes('no deploy.js'), 'refused, named')
  t.absent(ranRun(r), 'run.js not run')
})

test('imported: run() returns the structure, never throws for an entry, a test that cannot run its units neither, a target neither an entry nor a / form refused, an unknown / form thrown as before; no handler loaded until called; the caller\'s exec, its log and step kept', async (t) => {
  const { run } = await import(pathToFileURL(join(pkg, 'main.js')).href)
  t.absent(globalThis.handlersLoaded, 'imported: no handler loaded')
  const exec = standInExec()
  let a = await run('bundle/echo', { args: ['a'], flags: { k: 'v' }, exec })
  t.is(globalThis.handlersLoaded, 1, 'called: its module loaded')
  t.alike(JSON.parse(a.message), { protocol: 'bundle', action: 'echo', uri: ['.'], args: ['a'], flags: { k: 'v' } }, 'its form')
  t.alike(exec.entries, [{ level: 'info', event: 'echoed', line: 'the form said' }], 'the caller\'s exec: its log and step kept')
  a = await run('bundle/nope')
  t.alike([a.ok, a.refused], [false, true], 'no such entry: returned, refused')
  a = await run('bundle/run')
  t.alike([a.ok, a.refused], [false, true], 'bundle/run imported: refused')
  a = await run('bundle/run', { dryRun: true })
  t.is(a.attachments[0].value[0].action, 'run', 'bundle/run, a dry run: the entry')
  a = await run('bundle/throws', { exec: standInExec() })
  t.alike([a.ok, a.message], [false, 'the handler failed'], 'a throw: not ok, returned')
  const lines = []
  a = await run('bundle/test', { args: ['full'], print: l => lines.push(l) })
  t.alike([a.ok, a.attachments[0].name], [true, 'report'], 'a test: its report attached')
  t.ok(lines.includes('# bundle/test own'), 'its unit lines through print')
  a = await run('bundle/', { dryRun: true })
  t.ok(a.attachments[0].value.some(v => v.target === 'bundle/echo'), 'bundle/, a dry run: the entries')
  t.ok((await run('/', { dryRun: true })).includes('/run'), '/, a dry run: as today')
  for (const [target, what] of [['some', 'an unknown first argument'], ['other/x', 'a protocol the mapping has not'], [null, 'none']]) {
    a = await run(target)
    t.alike([a.target, a.ok, a.refused], [target, false, true], `${what}: refused, returned, never thrown, no fallback`)
  }
  await t.exception(() => run('/nope'), /no such entry: \/nope/, 'a / form it does not have: thrown, as before')
  a = await run('bundle/test', { args: ['full'], print: () => { throw new Error('its print broke') } })
  t.alike([a.target, a.ok, a.message, a.attachments], ['bundle/test', false, 'Failed: bundle/test full, its print broke', []], 'a test whose units cannot be run: not ok, the error\'s text, never thrown')
  const had = os.hasEnv('HAICC_BUILD') ? os.getEnv('HAICC_BUILD') : null
  os.setEnv('HAICC_BUILD', '1')
  a = await run('fix/deep/runtime-only', { exec: standInExec() })
  t.alike([a.ok, a.refused], [false, true], 'HAICC_BUILD set, read at the run: a build-false entry refused')
  os.unsetEnv('HAICC_BUILD')
  a = await run('fix/deep/runtime-only', { exec: standInExec() })
  t.is(a.ok, true, 'HAICC_BUILD not set: run')
  if (had !== null) os.setEnv('HAICC_BUILD', had)
})

test('dry-run: --dry-run passed on to every handler with the flags', async (t) => {
  let r = await main(['bundle/echo', 'a', '--k=v', '--dry-run'])
  t.is(r.code, 0, 'a dry run: exit 0')
  t.alike(JSON.parse(answerOf(r).message), { protocol: 'bundle', action: 'echo', uri: ['.'], args: ['a'], flags: { k: 'v', 'dry-run': true } }, 'its handler called, dry-run among its flags')
  r = await main(['bundle/careful', '--dry-run'])
  t.alike([answerOf(r).message, r.err], ['Would write.', ['info bundle.careful.careful: would write']], 'its handler\'s dry run')
  r = await main(['bundle/careful'])
  t.alike([answerOf(r).message, r.err], ['Wrote.', ['info bundle.careful.careful: wrote']], 'not a dry run: its handler run, no dry-run flag')
  const { run } = await import(pathToFileURL(join(pkg, 'main.js')).href)
  const exec = standInExec()
  const a = await run('bundle/echo', { flags: { k: 'v' }, dryRun: true, exec })
  t.alike(JSON.parse(a.message).flags, { k: 'v', 'dry-run': true }, 'imported, run()\'s dryRun: passed on with the flags')
})

test('a documentation package: no entries; bundle/ a dry run answers none, any other bundle/... refused, imported and on the command line; on the command line anything else nothing, as before', async (t) => {
  const docs = join(top, 'docs-stand-in')
  put(docs, 'package.json', { type: 'module', docs: true })
  writeDispatcher(docs)
  const { run } = await import(pathToFileURL(join(docs, 'main.js')).href)
  let a = await run('bundle/', { dryRun: true })
  t.alike([a.ok, a.attachments], [true, [{ name: 'targets', type: 'targets', value: [] }]], 'bundle/, a dry run: none')
  a = await run('bundle/test', { args: ['full'] })
  t.alike([a.ok, a.refused], [false, true], 'any other: refused')
  t.alike(await run('/', { dryRun: true }), [], '/, a dry run: as today')
  let r = await bare([join(docs, 'main.js'), 'bundle/', '--dry-run'])
  t.is(r.code, 0, 'the command line, bundle/ a dry run: exit 0')
  t.alike(JSON.parse(r.out.at(-1)), { target: 'bundle/', ok: true, message: 'Dry run: bundle/, no entries: a documentation package.', attachments: [{ name: 'targets', type: 'targets', value: [] }] }, 'no entries, the one structure')
  for (const args of [['bundle/'], ['bundle/test', 'full'], ['bundle/run', 'x']]) {
    r = await bare([join(docs, 'main.js'), ...args])
    t.is(r.code, 2, `the command line, ${args.join(' ')}: exit 2`)
    t.ok(JSON.parse(r.out.at(-1)).refused, `${args.join(' ')}: refused`)
  }
  for (const args of [['/run'], ['some'], ['other/x'], []]) {
    r = await bare([join(docs, 'main.js'), ...args])
    t.alike([r.code, r.out], [0, []], `the command line, ${args.join(' ') || 'no argument'}: as before, nothing`)
  }
  await t.exception(() => run(), /no such entry: \/run/, 'imported, no argument: /run, thrown, as before')
  a = await run('other/x')
  t.alike([a.target, a.refused], ['other/x', true], 'imported, neither an entry nor a / form: refused')
})

test('bundled: bare <bundle> /deploy <folder>, from the bundle', async (t) => {
  deployJs(answering(0))
  const out = join(top, 'sources')
  const entry = await bundlePackage({ folder: pkg, out, root: top, hosts: [platform] })
  t.ok(entry.entries.includes('deploy'), 'its manifest entry: deploy among its entries')
  const file = join(out, entry.file)
  const into = join(top, 'from-bundle')
  mkdirSync(into)
  const r = await bare([file, '/deploy', into], into)
  t.is(r.code, 0, 'exit 0')
  t.alike(given(r), { dir: into, from: file, bare: os.execPath() }, 'from: the bundle, a path')
  t.absent(ranRun(r), 'run.js not run')
})

test('the split layout: the generic tests in test/generic/, its own in test/specific/ named in no set, each by its name; validate and full taking its own, one in situ validate-in-situ', async (t) => {
  // a package beside the stand-in, its modules the stand-in's
  const split = join(top, 'split')
  mkdirSync(split)
  writeFileSync(join(split, 'package.json'), JSON.stringify({ type: 'module', modules: [] }) + '\n')
  symlinkSync(join(pkg, 'modules'), join(split, 'modules'))
  const deeper = ['..', '..', '..', 'modules', 'node_modules', 'brittle', 'index.js'].join('/')
  const pass = `import test from '${deeper}'\ntest('it passes', (t) => { t.pass() })\n`
  put(split, 'test/generic/gen/run.js', pass)
  put(split, 'test/specific/own/run.js', pass)
  put(split, 'test/specific/watch-in-situ/run.js', pass)
  put(split, 'test/validate.json', { description: 'on its own', tests: ['gen'] })
  put(split, 'test/full.json', { description: 'every test', tests: ['gen', 'modules'] })
  put(split, 'test/validate-in-situ.json', { description: 'deployed', tests: ['gen-in-situ'] })
  writeDispatcher(split)
  const units = async name => answerOf(await bare([join(split, 'main.js'), 'bundle/test', name, '--dry-run'])).attachments[0].value
  t.alike(await units('validate'), ['bundle/test own', 'bundle/test gen'], 'validate: its own, found in test/specific/, then its generic tests')
  t.alike(await units('full'), ['bundle/test own', 'bundle/test gen', 'bundle/test modules/fixture/handlers-mod'], 'full: validate\'s, and the modules\'')
  t.alike([await units('gen'), await units('own')], [['bundle/test gen'], ['bundle/test own']], 'each by its name, from both folders')
  const refused = answerOf(await bare([join(split, 'main.js'), 'bundle/test', 'watch-in-situ', '--dry-run']))
  const value = answerOf(await bare([join(split, 'main.js'), 'bundle/', '--dry-run'])).attachments[0].value
  t.ok(refused.refused && value.includes('/test/watch-in-situ'), 'its own in-situ test: not a unit of bundle/test, in validate-in-situ, its / form there')
  t.alike((await bare([join(split, 'main.js'), '/test/validate-in-situ', '--dry-run'])).out.map(l => JSON.parse(l)), [['/test/watch-in-situ']], 'validate-in-situ: its own in-situ test; the generic one without a folder, none')
  const r = await bare([join(split, 'main.js'), 'bundle/test', 'validate'], top, { build: true })
  t.is(r.code, 0, 'run: exit 0, each unit from its folder')
  t.is(answerOf(r).message, 'Passed: bundle/test validate, 2 units.', 'both passed')
})

hook('the scratch folder removed', () => { rmSync(top, { recursive: true, force: true }) })
