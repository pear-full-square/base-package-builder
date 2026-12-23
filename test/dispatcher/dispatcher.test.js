// lib/dispatcher.js, a package's dispatcher at assembly, on a stand-in
// package in a stand-in root (stand-in.js): its dispatcher/ as its base
// update gives it, its modules assembled by package-assemble.js from that
// root, its mapping owned, kept as written; then a fixture module put among
// its modules (its handlers) and its mapping (handlers/mapping/mapping.json).
// Its main.js copied, nothing generated; its mapping checked, a malformed
// entry refused, named, by assembly and bundling alike, nothing written.
// What main.js does at run time: the builder's dispatcher test
// (dispatcher-units' dispatch). The mapping generated from the records:
// the assemble test.
// Removed after.
import test, { hook } from 'brittle'
import { rmSync, readFileSync, existsSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawn } from 'bare-subprocess'
import os from 'bare-os'
import { checkMapping, refusedLine, copyMain } from '../../lib/dispatcher.js'
import { standIn, platform, put, withDispatcher } from '../stand-in.js'

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const { root: top } = standIn('dispatcher-')
const pkg = join(top, 'stand-in')

// A process run to its end: its exit code, its lines (standard output,
// standard error).
function bare (args, cwd = mod) {
  return new Promise(resolve => {
    const child = spawn(os.execPath(), args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    child.stdout.on('data', d => { out += d })
    child.stderr.on('data', d => { err += d })
    const lines = s => s.split('\n').filter(Boolean)
    child.on('close', code => resolve({ code, out: lines(out), err: lines(err) }))
  })
}

put(pkg, 'package.json', { type: 'module', modules: [], owns: ['handlers/mapping/'] })
put(pkg, 'run.js', "console.log('run.js ran')\n")
withDispatcher(pkg)
const assembled = await bare([join(mod, 'package-assemble.js'), pkg, `--root=${top}`])

// The fixture, after the assembly (which replaces modules/): a module the
// stand-in carries, its handlers.
put(pkg, 'modules/fixture/handlers-mod/package.json', { name: 'handlers-mod', type: 'module', main: 'index.js' })
put(pkg, 'modules/fixture/handlers-mod/index.js', [
  'export async function echo (exec, form) { return JSON.stringify(form) }',
  "export { more as renamed } from './more.js'",
  "export * from './more.js'",
  "export { plain } from './more.js'",
  ''
].join('\n'))
put(pkg, 'modules/fixture/handlers-mod/more.js', 'export const more = 1\nexport const starred = 2\nexport const plain = 3\n')
// Its mapping, keyed on <protocol>/<action> whole: a handler each, build
// true, runtime false; one for the runtime only, in a protocol of two
// segments.
const entry = (protocol, action, fn, flags = { build: true, runtime: false }) => ({ protocol, action, input: 'none', output: 'message', handler: `fixture/handlers-mod/${fn}`, ...flags })
const keyed = (...entries) => Object.fromEntries(entries.map(e => [`${e.protocol}/${e.action}`, e]))
const MAPPED = keyed(entry('bundle', 'echo', 'echo'), entry('fix/deep', 'runtime-only', 'echo', { build: false, runtime: true }))
// The mapping written: the fixture's, with more entries (or in its place,
// a value given whole).
const mapping = (extra = {}) => put(pkg, 'handlers/mapping/mapping.json', typeof extra === 'string' ? extra : { ...MAPPED, ...extra })
mapping()
const fixed = () => readFileSync(join(pkg, 'dispatcher', 'main.js'), 'utf8')
const main = () => readFileSync(join(pkg, 'main.js'), 'utf8')

test('the stand-in assembled: its main.js its dispatcher/main.js, copied, nothing generated', (t) => {
  t.is(assembled.code, 0, 'package-assemble.js: exit 0')
  t.is(main(), fixed(), 'main.js: dispatcher/main.js, byte for byte')
  t.absent(existsSync(join(pkg, 'test', 'run.js')), 'test/run.js not written: the builder\'s fixed runner')
  copyMain(pkg)
  t.is(main(), fixed(), 'copied again, the same')
  t.absent(main().includes('stand-in') || main().includes('fixture/handlers-mod'), 'nothing of the package in it')
})

test('the mapping: its entries read from handlers/mapping/mapping.json, each its fields; the old place not read; no file, none', (t) => {
  const { entries, problems } = checkMapping(pkg)
  t.alike(problems, [], 'no problems')
  t.alike(entries, Object.values(MAPPED), 'its entries, each its fields')
  put(pkg, 'handlers/mapping.json', { 'bundle/old': entry('bundle', 'old', 'echo') })
  t.absent(checkMapping(pkg).entries.some(e => e.action === 'old'), 'handlers/mapping.json, the old place: not read')
  rmSync(join(pkg, 'handlers', 'mapping.json'))
  t.alike(checkMapping(join(top, 'none')), { entries: [], problems: [] }, 'no mapping file: no entries')
})

test('checked: a malformed entry refused, named', (t) => {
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
    const { problems } = checkMapping(pkg)
    t.ok(problems.length && said.test(refusedLine(problems)), `${what}: refused, named`)
  }
  mapping({ 'bundle/plain': entry('bundle', 'plain', 'plain') })
  t.alike(checkMapping(pkg).problems, [], 'a re-export by its own name, export { a } from: counted')
  mapping({ 'bundle/test': entry('bundle', 'test', 'echo') })
  t.alike(checkMapping(pkg).problems, [], 'bundle/test not reserved: an entry like any other, mapped onto test/run-bag by its record')
  mapping()
})

test('a malformed entry refused by bundling and assembly alike: a line on standard error naming it, exit 2, nothing written', async (t) => {
  const before = main()
  mapping({ 'bundle/bad': { protocol: 'bundle', action: 'bad' } })
  const out = join(top, 'refused-sources')
  let r = await bare([join(mod, 'package-bundle.js'), pkg, `--out=${out}`, `--root=${top}`, `--hosts=${platform}`])
  t.is(r.code, 2, 'package-bundle.js: exit 2')
  t.alike(r.out, [], 'nothing printed')
  t.is(r.err.length, 1, 'one line on standard error')
  t.ok(r.err[0].startsWith('the handler mapping refused: handlers/mapping/mapping.json, bundle/bad: no input, output, handler, build, runtime'), 'the entry, what is wrong')
  t.absent(existsSync(out), 'no bundle written')
  mapping()
  r = await bare([join(mod, 'package-assemble.js'), pkg, `--root=${top}`])
  t.is(r.code, 2, 'package-assemble.js, its mapping naming a module the root does not have: exit 2')
  t.is(r.err.length, 1, 'one line on standard error')
  t.ok(r.err[0].includes('handlers/mapping/mapping.json, bundle/echo: its handler\'s module, fixture/handlers-mod, not carried'), 'checked against what it would carry, named')
  t.ok(existsSync(join(pkg, 'modules', 'fixture', 'handlers-mod', 'index.js')) && existsSync(join(pkg, 'modules', 'node_modules', 'bare-os')), 'modules/ untouched')
  t.is(main(), before, 'main.js not written')
})

hook('the scratch folder removed', () => { rmSync(top, { recursive: true, force: true }) })
