// The generated dispatcher (lib/dispatcher.js), on a stand-in package in a
// stand-in root (stand-in.js): its package.json, its modules assembled by
// package-assemble.js from that root (its own modules/node_modules: the
// dispatcher's imports and brittle's), a run.js that says it ran and what
// it was given, and a deploy.js written by each case (none: the reserved
// line); its main.js written again after each. Its handler mapping: a
// fixture module put among its modules (its handlers, a test of its own),
// its records (handlers/<protocol>/<action>.json), tests of its own (one
// that fails, one in situ) and sets. Run from its folder (bare main.js,
// HAICC_BUILD only where a case sets it), imported (its main.js), and from
// its bundle (package-bundle.js into a sources folder of its own, the
// running platform its host). Removed after.
import test, { hook } from 'brittle'
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, symlinkSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath, pathToFileURL } from 'bare-url'
import { spawn } from 'bare-subprocess'
import os from 'bare-os'
import { writeDispatcher, bundlePackage } from '../index.js'
import { standIn, platform, put, standInExec } from './stand-in.js'

const mod = join(dirname(fileURLToPath(import.meta.url)), '..')
const { root: top } = standIn('dispatcher-')
const pkg = join(top, 'stand-in')

// A process run to its end: its exit code, its lines (standard output,
// standard error). HAICC_BUILD only when build is asked for.
function bare (args, cwd = top, { build = false } = {}) {
  const env = Object.fromEntries(os.getEnvKeys().filter(k => k !== 'HAICC_BUILD').map(k => [k, os.getEnv(k)]))
  if (build) env.HAICC_BUILD = '1'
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
  "export async function careful (exec, form) { exec.log('info', 'careful', form.dryRun ? 'would write' : 'wrote'); return JSON.stringify(form) }",
  "export async function asks (exec, { args }) { exec.log('info', 'asking', args.join(' ')); const r = await exec.run(args); return { message: `It said: ${r.message}`, attachments: r.attachments } }",
  "export async function asksLine (exec, { args }) { return exec.run(args.join(' ')) }",
  "export async function cautious (exec, { args, dryRun }) { exec.log('info', 'cautious', dryRun ? 'a dry run' : 'a run'); const r = await exec.run(args); return r.message }",
  ''
].join('\n'))
put(pkg, 'modules/fixture/handlers-mod/more.js', 'export const more = 1\nexport const starred = 2\nexport const plain = 3\n')
put(pkg, 'modules/fixture/handlers-mod/test/own.test.js', "import test from 'brittle'\ntest('the module\\'s own', (t) => { t.pass() })\n")
// Its records: a handler each, build true, runtime false; and one for the
// runtime only, in a protocol of its own.
const record = (protocol, action, fn, flags = { build: true, runtime: false }) => ({ protocol, action, handler: `fixture/handlers-mod/${fn}`, input: 'none', output: 'message', description: `The fixture's ${fn}.`, ...flags })
for (const fn of ['echo', 'attaches', 'throws', 'other', 'logs', 'stepfails', 'asks']) put(pkg, `handlers/bundle/${fn}.json`, record('bundle', fn, fn))
put(pkg, 'handlers/bundle/asks-line.json', record('bundle', 'asks-line', 'asksLine'))
// One declaring a dry run of its handler's.
put(pkg, 'handlers/bundle/careful.json', { ...record('bundle', 'careful', 'careful'), dryRun: true })
put(pkg, 'handlers/bundle/cautious.json', { ...record('bundle', 'cautious', 'cautious'), dryRun: true })
put(pkg, 'handlers/fix/runtime-only.json', record('fix', 'runtime-only', 'echo', { build: false, runtime: true }))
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
writeDispatcher(pkg)

test('the stand-in assembled: its own modules, its dispatcher', (t) => {
  t.is(assembled.code, 0, 'package-assemble.js: exit 0')
  t.ok(existsSync(join(pkg, 'modules', 'node_modules', 'bare-os')), 'its modules/node_modules: the dispatcher\'s imports')
  t.ok(existsSync(join(pkg, 'main.js')), 'its main.js')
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

test('the mapping: the declared records and the generated, each its flags; bundle/ a dry run, the / forms after; not a dry run, refused', async (t) => {
  let r = await main(['bundle/', '--dry-run'])
  t.is(r.code, 0, 'exit 0')
  const a = answerOf(r)
  t.alike([a.target, a.ok, a.attachments.map(x => [x.name, x.type])], ['bundle/', true, [['targets', 'targets']]], 'the one structure, the list attached as targets')
  const value = a.attachments[0].value
  const records = Object.fromEntries(value.filter(v => typeof v === 'object').map(v => [v.target, [v.build, v.runtime]]))
  t.alike(records['bundle/echo'], [true, false], 'a declared record, its flags')
  t.alike(records['fix/runtime-only'], [false, true], 'one for the runtime only, its flags')
  for (const g of ['bundle/run', 'bundle/deploy', 'bundle/test/own', 'bundle/test/broken', 'bundle/test/full', 'bundle/test/bad', 'bundle/test/modules', 'bundle/test/modules/fixture/handlers-mod']) t.alike(records[g], [true, false], `generated: ${g}, build, not runtime`)
  const forms = value.filter(v => typeof v === 'string')
  t.ok(['/run', '/deploy', '/test/own', '/test/thing-in-situ', '/test/situ', '/test/modules'].every(f => forms.includes(f)), 'then the / forms, the in-situ ones among them')
  t.is(value.findIndex(v => typeof v === 'string'), Object.keys(records).length, 'the records first')
  r = await main(['bundle/'])
  t.is(r.code, 2, 'bundle/ not a dry run: exit 2')
  t.ok(answerOf(r).refused, 'refused')
})

test('in situ: no record for a unit whose name ends -in-situ, nor for a set that names one, through the sets it names too; their / forms run', async (t) => {
  for (const target of ['bundle/test/thing-in-situ', 'bundle/test/situ', 'bundle/test/outer']) {
    const r = await main([target, '--dry-run'])
    t.is(r.code, 2, `${target}: exit 2`)
    t.ok(answerOf(r).message.includes('no such record'), `${target}: no such record`)
  }
  const r = await main(['/test/situ'])
  t.is(r.code, 0, '/test/situ: run, exit 0')
  t.alike(answerOf(r).units.map(u => u.unit), ['/test/own', '/test/thing-in-situ'], 'its units, as today')
})

test('checked when written: a malformed record refused, named, nothing written', async (t) => {
  const before = readFileSync(join(pkg, 'main.js'), 'utf8')
  const good = record('bundle', 'bad', 'echo')
  const drop = f => { const r = { ...good }; delete r[f]; return r }
  const cases = [
    ['handlers/bundle/bad.json', drop('description'), /handlers\/bundle\/bad\.json: no description/, 'a field missing'],
    ['handlers/bundle/bad.json', { ...good, build: 'yes' }, /build and runtime, each true or false/, 'a flag not a boolean'],
    ['handlers/bundle/bad.json', { ...good, build: false, runtime: false }, /both flags false/, 'both flags false'],
    ['handlers/bundle/bad.json', { ...good, dryRun: 'yes' }, /dryRun, true or false where stated/, 'dryRun stated, not a boolean'],
    ['handlers/bundle/bad.json', { ...good, handler: 'echo' }, /not <org>\/<module>\/<function>/, 'its handler not <org>/<module>/<function>'],
    ['handlers/bundle/bad.json', { ...good, action: 'other-name' }, /bundle\/other-name, not its file's/, 'its action not its file\'s'],
    ['handlers/fix/bad.json', good, /bundle\/bad, not its file's/, 'its protocol not its file\'s'],
    ['handlers/bundle/run.json', { ...good, action: 'run' }, /bundle\/run: reserved/, 'bundle/run reserved'],
    ['handlers/bundle/deploy.json', { ...good, action: 'deploy' }, /bundle\/deploy: reserved/, 'bundle/deploy reserved, whatever the package has'],
    ['handlers/bundle/test/x.json', { ...good, action: 'test/x' }, /bundle\/test\/x: reserved/, 'bundle/test/... reserved'],
    ['handlers/bundle/bad.json', { ...good, handler: 'fixture/nope/echo' }, /fixture\/nope, not carried/, 'its module not carried'],
    ['handlers/bundle/bad.json', { ...good, handler: 'fixture/handlers-mod/missing' }, /missing, not exported by fixture\/handlers-mod by its own name/, 'its function not exported'],
    ['handlers/bundle/bad.json', { ...good, handler: 'fixture/handlers-mod/renamed' }, /renamed, not exported by fixture\/handlers-mod by its own name/, 'a re-export renamed, export { a as b } from: not counted'],
    ['handlers/bundle/bad.json', { ...good, handler: 'fixture/handlers-mod/starred' }, /starred, not exported by fixture\/handlers-mod by its own name/, 'a re-export of everything, export * from: not counted'],
    ['handlers/bundle/bad.json', '{ not json', /handlers\/bundle\/bad\.json: not JSON/, 'not JSON'],
    ['handlers/bad.json', good, /handlers\/bad\.json: not a record's place/, 'not at handlers/<protocol>/<action>.json']
  ]
  for (const [file, value, said, what] of cases) {
    put(pkg, file, value)
    await t.exception(() => writeDispatcher(pkg), said, `${what}: refused, named`)
    rmSync(join(pkg, file))
  }
  rmSync(join(pkg, 'handlers', 'bundle', 'test'), { recursive: true, force: true })
  t.is(readFileSync(join(pkg, 'main.js'), 'utf8'), before, 'main.js not written')
  put(pkg, 'handlers/bundle/plain.json', record('bundle', 'plain', 'plain'))
  t.execution(() => writeDispatcher(pkg), 'a re-export by its own name, export { a } from: counted')
  rmSync(join(pkg, 'handlers', 'bundle', 'plain.json'))
  writeDispatcher(pkg)
  t.is(readFileSync(join(pkg, 'main.js'), 'utf8'), before, 'the records as they were: written again, the same')
})

test('a malformed record refused by bundling and assembly alike: a line on standard error naming it, exit 2, nothing written', async (t) => {
  const before = readFileSync(join(pkg, 'main.js'), 'utf8')
  put(pkg, 'handlers/bundle/bad.json', { protocol: 'bundle', action: 'bad' })
  const out = join(top, 'refused-sources')
  let r = await bare([join(mod, 'package-bundle.js'), pkg, `--out=${out}`, `--root=${top}`, `--hosts=${platform}`], mod)
  t.is(r.code, 2, 'package-bundle.js: exit 2')
  t.alike(r.out, [], 'nothing printed')
  t.is(r.err.length, 1, 'one line on standard error')
  t.ok(r.err[0].startsWith('the handler mapping refused: handlers/bundle/bad.json: no handler, input, output, description, build, runtime'), 'the record, what is wrong')
  t.absent(existsSync(out), 'no bundle written')
  rmSync(join(pkg, 'handlers', 'bundle', 'bad.json'))
  r = await bare([join(mod, 'package-assemble.js'), pkg, `--root=${top}`], mod)
  t.is(r.code, 2, 'package-assemble.js, its records naming a module the root does not have: exit 2')
  t.is(r.err.length, 1, 'one line on standard error')
  t.ok(r.err[0].includes('handlers/bundle/echo.json: its handler\'s module, fixture/handlers-mod, not carried'), 'checked against what it would carry, named')
  t.ok(existsSync(join(pkg, 'modules', 'fixture', 'handlers-mod', 'index.js')) && existsSync(join(pkg, 'modules', 'node_modules', 'bare-os')), 'modules/ untouched')
  t.is(readFileSync(join(pkg, 'main.js'), 'utf8'), before, 'main.js not written')
})

test('HAICC_BUILD set: a record whose build flag is false refused, named, exit 2; without it, run; a / form unchecked', async (t) => {
  let r = await main(['fix/runtime-only'], { build: true })
  t.is(r.code, 2, 'HAICC_BUILD set: exit 2')
  const a = answerOf(r)
  t.alike([a.target, a.ok, a.refused], ['fix/runtime-only', false, true], 'refused')
  t.ok(a.message.includes('build flag false'), 'named: its build flag')
  r = await main(['fix/runtime-only'])
  t.is(r.code, 0, 'without HAICC_BUILD: run, exit 0')
  t.is(JSON.parse(answerOf(r).message).action, 'runtime-only', 'its handler called')
  r = await main(['bundle/echo'], { build: true })
  t.is(r.code, 0, 'a build record, HAICC_BUILD set: run')
  r = await main(['/test/full'], { build: true })
  t.is(r.code, 0, 'a / form, HAICC_BUILD set: exit 0')
  t.alike(Object.keys(answerOf(r)), ['target', 'ok', 'units'], 'today\'s answer, unchecked')
})

test('no such record: refused, exit 2, its protocol the mapping\'s; one line, nothing on standard error', async (t) => {
  for (const target of ['bundle/nope', 'fix/nope', 'bundle/test/nope']) {
    const r = await main([target])
    t.is(r.code, 2, `${target}: exit 2`)
    t.is(r.out.length, 1, `${target}: one line`)
    t.alike(r.err, [], `${target}: nothing on standard error`)
    const a = answerOf(r)
    t.alike([a.target, a.ok, a.refused, a.attachments], [target, false, true, []], `${target}: the structure, refused`)
    t.ok(a.message.startsWith('Refused: no such record'), `${target}: why`)
  }
})

test('the fallback, as before the handler mapping: anything else, none among it, /run, every argument run.js\'s; a record\'s form no record refused; bundle/run and /run given no target', async (t) => {
  const cases = [
    [[join(top, 'a-dir')], 'a folder\'s absolute path'],
    [['/nope', 'x'], 'a / form it does not have'],
    [['start', '--work=x'], 'start --work=x'],
    [['--work=w', '--sources=s'], 'flags first'],
    [['--help'], '--help'],
    [['other/x'], 'a protocol the mapping has not'],
    [[], 'no argument']
  ]
  for (const [args, what] of cases) {
    const r = await main(args)
    t.is(r.code, 0, `${what}: exit 0`)
    t.alike(runGot(r), args, `${what}: run.js ran, every argument its`)
  }
  let r = await main(['bundle/nope'])
  t.alike([r.code, answerOf(r).refused], [2, true], 'a record\'s form, no such record: refused, exit 2')
  t.absent(ranRun(r), 'run.js not run')
  r = await main(['bundle/run', 'a', '--dry-run', '--log=debug'], { build: true })
  t.alike(runGot(r), ['a', '--dry-run', '--log=debug'], 'bundle/run: no target, every other argument as given')
  r = await main(['/run', 'a'])
  t.alike(runGot(r), ['a'], '/run: no target')
})

test('a handler: called with its form, flags and args; the command line\'s exec, its entries on standard error', async (t) => {
  const r = await main(['bundle/echo', 'x', '--k=v', '--b', 'y', '--log=info'])
  t.is(r.code, 0, 'exit 0')
  t.is(r.out.length, 1, 'one line on standard output')
  t.alike(JSON.parse(answerOf(r).message), { protocol: 'bundle', action: 'echo', uri: ['.'], args: ['x', 'y'], flags: { k: 'v', b: true } }, '--x=y a flag, --x true, the rest args; --log the dispatcher\'s')
  t.alike(r.err, ['info bundle.echo.echoed: the form said'], 'its entry, under its protocol and action')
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
  r = await main(['bundle/stepfails', '--log=verbose'])
  t.is(r.code, 1, 'a step that throws: exit 1')
  t.ok(/^verbose bundle\.stepfails\.work: Working: failed, it broke \(\d+ ms\)$/.test(r.err[0]), 'logged, its line\'s period off before ": failed"')
  r = await main(['bundle/other'])
  t.is(r.code, 1, 'another member: exit 1')
  t.ok(answerOf(r).message.startsWith('exec.find: not given here'), 'refused, named')
})

test('the one output structure: a message and its attachments; a throw not ok, exit 1, its message the error\'s; a dry run the record', async (t) => {
  let r = await main(['bundle/attaches'])
  t.is(r.code, 0, 'exit 0')
  t.alike(answerOf(r), { target: 'bundle/attaches', ok: true, message: 'Attached: one.', attachments: [{ name: 'one', type: 'number', value: 1 }] }, 'its message and attachments')
  r = await main(['bundle/throws'])
  t.is(r.code, 1, 'a throw: exit 1')
  t.alike(answerOf(r), { target: 'bundle/throws', ok: false, message: 'the handler failed', attachments: [] }, 'not ok, its message the error\'s')
  t.alike(r.err, ['info bundle.throws.throwing: about to'], 'what it logged before')
  r = await main(['bundle/echo', '--dry-run'])
  t.is(r.code, 0, 'a dry run: exit 0')
  t.alike(answerOf(r).attachments, [{ name: 'targets', type: 'targets', value: [record('bundle', 'echo', 'echo')] }], 'the record itself, nothing run')
  t.alike(r.err, [], 'nothing logged')
})

test('a test record: its units each its own process, their lines on standard error, its report attached, its names in the form called', async (t) => {
  let r = await main(['bundle/test/bad'], { build: true })
  t.is(r.code, 1, 'a unit failed: exit 1')
  t.is(r.out.length, 1, 'one line on standard output')
  const a = answerOf(r)
  t.ok(a.message.startsWith('Failed: bundle/test/bad, 1 of 2 units.'), 'its message, the outcome first')
  t.ok(a.message.includes('bundle/test/broken: its own'), 'what failed')
  t.alike(a.attachments.map(x => [x.name, x.type]), [['report', 'report']], 'its report attached')
  const report = a.attachments[0].value
  t.alike([report.target, report.ok, report.units.map(u => [u.unit, u.ok])], ['bundle/test/bad', false, [['bundle/test/own', true], ['bundle/test/broken', false]]], 'its names in the form called')
  t.ok(r.err.includes('# bundle/test/own') && r.err.includes('# bundle/test/broken'), 'each unit\'s heading on standard error')
  t.ok(r.err.some(l => l.startsWith('# tests = ')), 'brittle\'s lines on standard error')
  r = await main(['bundle/test/full'])
  t.is(r.code, 0, 'passed: exit 0')
  t.is(answerOf(r).message, 'Passed: bundle/test/full, 2 units.', 'its message')
  r = await main(['bundle/test/full', '--dry-run'])
  t.alike(answerOf(r).attachments[0].value, ['bundle/test/own', 'bundle/test/modules/fixture/handlers-mod'], 'a dry run: its units, nothing run')
  r = await main(['/test/full'])
  t.alike(answerOf(r).units.map(u => u.unit), ['/test/own', '/test/modules/fixture/handlers-mod'], 'through the alias: its names as today')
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

test('imported: run() returns the structure, never throws for a record, a test that cannot run its units neither, a target neither a record nor a / form refused, an unknown / form thrown as before; no handler loaded until called; the caller\'s exec wrapped, its log and step kept, run added', async (t) => {
  const { run } = await import(pathToFileURL(join(pkg, 'main.js')).href)
  t.absent(globalThis.handlersLoaded, 'imported: no handler loaded')
  const exec = standInExec()
  let a = await run('bundle/echo', { args: ['a'], flags: { k: 'v' }, exec })
  t.is(globalThis.handlersLoaded, 1, 'called: its module loaded')
  t.alike(JSON.parse(a.message), { protocol: 'bundle', action: 'echo', uri: ['.'], args: ['a'], flags: { k: 'v' } }, 'its form')
  t.alike(exec.entries, [{ level: 'info', event: 'echoed', line: 'the form said' }], 'the caller\'s exec wrapped: its log and step kept')
  a = await run('bundle/nope')
  t.alike([a.ok, a.refused], [false, true], 'no such record: returned, refused')
  a = await run('bundle/run')
  t.alike([a.ok, a.refused], [false, true], 'bundle/run imported: refused')
  a = await run('bundle/run', { dryRun: true })
  t.is(a.attachments[0].value[0].action, 'run', 'bundle/run, a dry run: the record')
  a = await run('bundle/throws', { exec: standInExec() })
  t.alike([a.ok, a.message], [false, 'the handler failed'], 'a throw: not ok, returned')
  const lines = []
  a = await run('bundle/test/full', { print: l => lines.push(l) })
  t.alike([a.ok, a.attachments[0].name], [true, 'report'], 'a test: its report attached')
  t.ok(lines.includes('# bundle/test/own'), 'its unit lines through print')
  a = await run('bundle/', { dryRun: true })
  t.ok(a.attachments[0].value.some(v => v.target === 'bundle/echo'), 'bundle/, a dry run: the records')
  t.ok((await run('/', { dryRun: true })).includes('/run'), '/, a dry run: as today')
  for (const [target, what] of [['some', 'an unknown first argument'], ['other/x', 'a protocol the mapping has not'], [null, 'none']]) {
    a = await run(target)
    t.alike([a.target, a.ok, a.refused], [target, false, true], `${what}: refused, returned, never thrown, no fallback`)
  }
  await t.exception(() => run('/nope'), /no such entry: \/nope/, 'a / form it does not have: thrown, as before')
  a = await run('bundle/test/full', { print: () => { throw new Error('its print broke') } })
  t.alike([a.target, a.ok, a.message, a.attachments], ['bundle/test/full', false, 'Failed: bundle/test/full, its print broke', []], 'a test whose units cannot be run: not ok, the error\'s text, never thrown')
  const had = os.hasEnv('HAICC_BUILD') ? os.getEnv('HAICC_BUILD') : null
  os.setEnv('HAICC_BUILD', '1')
  a = await run('fix/runtime-only', { exec: standInExec() })
  t.alike([a.ok, a.refused], [false, true], 'HAICC_BUILD set, read at the run: a build-false record refused')
  os.unsetEnv('HAICC_BUILD')
  a = await run('fix/runtime-only', { exec: standInExec() })
  t.is(a.ok, true, 'HAICC_BUILD not set: run')
  if (had !== null) os.setEnv('HAICC_BUILD', had)
})

test('a record declaring dryRun: --dry-run passed on, its handler called with dryRun in its form; without it false; a record without it the record said, nothing run', async (t) => {
  let r = await main(['bundle/careful', 'a', '--k=v', '--dry-run'])
  t.is(r.code, 0, 'a dry run: exit 0')
  t.alike(JSON.parse(answerOf(r).message), { protocol: 'bundle', action: 'careful', uri: ['.'], args: ['a'], flags: { k: 'v' }, dryRun: true }, 'its handler called, dryRun true in its form, --dry-run not a flag')
  t.alike(r.err, ['info bundle.careful.careful: would write'], 'its handler\'s dry run')
  r = await main(['bundle/careful', 'a'])
  t.alike(JSON.parse(answerOf(r).message).dryRun, false, 'not a dry run: dryRun false in its form')
  t.alike(r.err, ['info bundle.careful.careful: wrote'], 'its handler run')
  r = await main(['bundle/echo', '--dry-run'])
  t.alike([r.code, answerOf(r).message, r.err], [0, 'Dry run: bundle/echo, nothing run.', []], 'a record without it: as before, the record said, nothing run')
  const { run } = await import(pathToFileURL(join(pkg, 'main.js')).href)
  const exec = standInExec()
  const a = await run('bundle/careful', { dryRun: true, exec })
  t.is(JSON.parse(a.message).dryRun, true, 'imported, run()\'s dryRun: passed on')
  t.alike(exec.entries, [{ level: 'info', event: 'careful', line: 'would write' }], 'the caller\'s exec')
  const value = answerOf(await main(['bundle/careful', '--dry-run'])).attachments
  t.alike(value, [], 'its answer its handler\'s, no targets attachment')
})

test('exec.run(words): another record requested as on the command line, what it says returned; its entries under the outer target, the nested target inside the event; --log refused; a / form refused; the outer dry run carried in', async (t) => {
  let r = await main(['bundle/asks', 'bundle/logs'])
  t.is(r.code, 0, 'exit 0')
  t.alike(answerOf(r), { target: 'bundle/asks', ok: true, message: 'It said: Counted 3.', attachments: [] }, 'what it said, { message, attachments }')
  t.alike(r.err, ['info bundle.asks.asking: bundle/logs', 'info bundle.asks.bundle/logs.done: Done: 3.'], 'the command line\'s exec: the nested target inside the event')
  r = await main(['bundle/asks', 'bundle/attaches'])
  t.alike(answerOf(r).attachments, [{ name: 'one', type: 'number', value: 1 }], 'its attachments')
  const { run } = await import(pathToFileURL(join(pkg, 'main.js')).href)
  // an importer's exec as CPI's action.js gives it: log and step only, another member refused
  const inner = standInExec()
  const exec = new Proxy({ log: inner.log, step: inner.step }, {
    get (given, k) {
      if (typeof k !== 'string' || k === 'then' || k in given) return given[k]
      throw new Error(`exec.${k}: not given here`)
    }
  })
  let a = await run('bundle/asks', { args: ['bundle/asks', 'bundle/logs'], exec })
  t.alike([a.ok, a.message], [true, 'It said: It said: Counted 3.'], 'the importer\'s exec wrapped, run added; a request inside a request')
  t.alike(inner.entries.map(e => [e.level, e.event]), [['info', 'asking'], ['info', 'bundle/asks.asking'], ['verbose', 'bundle/asks.bundle/logs.count'], ['info', 'bundle/asks.bundle/logs.done'], ['debug', 'bundle/asks.bundle/logs.detail']], 'each entry through the importer\'s log and step, the targets inside the event')
  inner.entries.length = 0
  a = await run('bundle/asks', { args: ['bundle/careful', 'x', '--dry-run', '--k=v'], exec })
  t.alike(JSON.parse(a.message.slice('It said: '.length)), { protocol: 'bundle', action: 'careful', uri: ['.'], args: ['x'], flags: { k: 'v' }, dryRun: true }, 'its words parsed as on the command line, --dry-run passed on')
  a = await run('bundle/asks', { args: ['bundle/echo', '--dry-run'], exec })
  t.alike([a.message, a.attachments[0].name], ['It said: Dry run: bundle/echo, nothing run.', 'targets'], 'a record without dryRun: the record said, nothing run')
  a = await run('bundle/asks', { args: ['bundle/throws'], exec })
  t.alike([a.ok, a.message], [false, 'the handler failed'], 'its failure thrown, the outer not ok, its message the error\'s')
  a = await run('bundle/asks', { args: ['bundle/nope'], exec })
  t.alike([a.ok, a.message.startsWith('Refused: no such record, bundle/nope')], [false, true], 'a refusal thrown')
  a = await run('bundle/asks', { args: ['/run'], exec })
  t.alike([a.ok, a.message], [false, 'exec.run: /run, not a record: a request reaches a record only, <protocol>/<action>'], 'a / form: not a record, thrown, said so')
  a = await run('bundle/asks', { args: ['bundle/logs', '--log=debug'], exec })
  t.alike([a.ok, a.message], [false, 'exec.run: bundle/logs, --log refused: a request inside another logs at the outer exec\'s level'], '--log in its words: refused, thrown, the level the outer exec\'s')
  a = await run('bundle/asks', { args: ['bundle/other'], exec })
  t.alike([a.ok, a.message], [false, 'exec.find: not given here'], 'another member: the importer\'s exec, as given')
  a = await run('bundle/asks-line', { args: ['bundle/logs'], exec })
  t.alike([a.ok, a.message.startsWith('exec.run(words): its words an array')], [false, true], 'a line, not its words: thrown')
  // the outer request's dry run carried into its requests
  inner.entries.length = 0
  a = await run('bundle/cautious', { args: ['bundle/careful', 'x'], dryRun: true, exec })
  t.is(JSON.parse(a.message).dryRun, true, 'an outer dry run: a nested record declaring dryRun given it, no --dry-run in its words')
  t.ok(inner.entries.some(e => e.event === 'bundle/careful.careful' && e.line === 'would write'), 'its handler\'s dry run')
  inner.entries.length = 0
  a = await run('bundle/cautious', { args: ['bundle/echo', 'x'], dryRun: true, exec })
  t.alike([a.ok, a.message], [true, 'Dry run: bundle/echo, nothing run.'], 'an outer dry run: a nested record without dryRun, the record said')
  t.absent(inner.entries.some(e => e.event.includes('echoed')), 'never run')
  a = await run('bundle/cautious', { args: ['bundle/careful', 'x'], exec })
  t.is(JSON.parse(a.message).dryRun, false, 'no outer dry run: none carried')
})

test('a documentation package: no records; bundle/ a dry run answers none, any other bundle/... refused, imported and on the command line; on the command line anything else nothing, as before', async (t) => {
  const docs = join(top, 'docs-stand-in')
  put(docs, 'package.json', { type: 'module', docs: true })
  writeDispatcher(docs)
  const { run } = await import(pathToFileURL(join(docs, 'main.js')).href)
  let a = await run('bundle/', { dryRun: true })
  t.alike([a.ok, a.attachments], [true, [{ name: 'targets', type: 'targets', value: [] }]], 'bundle/, a dry run: none')
  a = await run('bundle/test/full')
  t.alike([a.ok, a.refused], [false, true], 'any other: refused')
  t.alike(await run('/', { dryRun: true }), [], '/, a dry run: as today')
  let r = await bare([join(docs, 'main.js'), 'bundle/', '--dry-run'])
  t.is(r.code, 0, 'the command line, bundle/ a dry run: exit 0')
  t.alike(JSON.parse(r.out.at(-1)), { target: 'bundle/', ok: true, message: 'Dry run: bundle/, no records: a documentation package.', attachments: [{ name: 'targets', type: 'targets', value: [] }] }, 'no records, the one structure')
  for (const args of [['bundle/'], ['bundle/test/full'], ['bundle/run', 'x']]) {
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
  t.alike([a.target, a.refused], ['other/x', true], 'imported, neither a record nor a / form: refused')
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
  const units = async target => answerOf(await bare([join(split, 'main.js'), target, '--dry-run'])).attachments[0].value
  t.alike(await units('bundle/test/validate'), ['bundle/test/own', 'bundle/test/gen'], 'validate: its own, found in test/specific/, then its generic tests')
  t.alike(await units('bundle/test/full'), ['bundle/test/own', 'bundle/test/gen', 'bundle/test/modules/fixture/handlers-mod'], 'full: validate\'s, and the modules\'')
  const value = answerOf(await bare([join(split, 'main.js'), 'bundle/', '--dry-run'])).attachments[0].value
  t.ok(['bundle/test/gen', 'bundle/test/own'].every(g => value.some(v => v.target === g)), 'a record each, bundle/test/<name>, from both folders')
  t.ok(!value.some(v => v.target === 'bundle/test/validate-in-situ' || v.target === 'bundle/test/watch-in-situ') && value.includes('/test/watch-in-situ'), 'its own in-situ test: no record, in validate-in-situ, its / form there')
  t.alike((await bare([join(split, 'main.js'), '/test/validate-in-situ', '--dry-run'])).out.map(l => JSON.parse(l)), [['/test/watch-in-situ']], 'validate-in-situ: its own in-situ test; the generic one without a folder, none')
  const r = await bare([join(split, 'main.js'), 'bundle/test/validate'], top, { build: true })
  t.is(r.code, 0, 'run: exit 0, each unit from its folder')
  t.is(answerOf(r).message, 'Passed: bundle/test/validate, 2 units.', 'both passed')
})

hook('the scratch folder removed', () => { rmSync(top, { recursive: true, force: true }) })
