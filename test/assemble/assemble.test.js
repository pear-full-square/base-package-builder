// package-assemble.js's copy of a module, on a stand-in package in a
// stand-in root (stand-in.js): the module its repository as is, its
// package.json's state, LICENSE, a page and a dotfile included, a record/
// and a log below its top too; its git store, an installed node_modules/,
// a run's record/ and log at its top left out; its line. And the handler,
// package/assemble, with a stand-in exec (stand-in.js): its answer and
// steps, its main.js its dispatcher/main.js copied, a dry run, its
// boundary, a package without its dispatcher and its mapping refused. Its
// bags' index, test/bags.json: each bag's name its folders, atomic and
// composite, a name in two families, written the same at a second run. Its
// mapping, handlers/mapping/mapping.json, generated from its actions'
// records, the base's protocol folders and its own: an action without its
// record, a malformed one, refused; an owned mapping kept. Each stand-in
// package its dispatcher/, as its base update gives it.
// Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync, existsSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import os from 'bare-os'
import { walk } from '../../lib/walk.js'
import { assemble } from '../../index.js'
import { bagsOf } from '../../lib/bags.js'
import { standIn, put, platform, standInExec, withDispatcher } from '../stand-in.js'

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const { root } = standIn('assemble-')
const m = join(root, 'pear-full-square', 'm')
const pkg = join(root, 'stand-in')
put(root, 'package.json', { workspaces: ['pear-full-square/m'], assemble: { platforms: [platform] } })
put(m, 'package.json', { name: 'm', type: 'module', main: 'index.js', status: 'active', pending: ['an issue'] })
put(m, 'index.js', "import fs from 'bare-fs'\nexport default fs\nexport async function act () { return 'Acted.' }\n")
put(m, 'README.md', '# m\n')
put(m, 'LICENSE', 'MIT\n')
put(m, '.hidden', 'a dotfile\n')
put(m, '.git/HEAD', 'ref: refs/heads/main\n')
put(m, 'node_modules/x/index.js', '')
put(m, 'record/r.json', '{}\n')
put(m, 'log', 'a run\n')
put(m, 'lib/record/r.json', '{}\n')
put(m, 'lib/log', 'not a run\'s\n')
put(pkg, 'package.json', { type: 'module', modules: ['pear-full-square/m'] })
put(pkg, 'run.js', "console.log('run.js ran')\n")
withDispatcher(pkg)
const r = spawnSync(os.execPath(), [join(mod, 'package-assemble.js'), pkg, `--root=${root}`], { cwd: mod, stdio: ['ignore', 'pipe', 'pipe'] })
const copied = join(pkg, 'modules', 'pear-full-square', 'm')
const files = d => walk(d).map(f => f.path)

test('a module copied as is: its state, LICENSE, a page and a dotfile, a record/ and a log below its top; not its git store, node_modules, record and log at its top', (t) => {
  t.is(r.status, 0, 'package-assemble.js: exit 0')
  t.alike(files(copied), ['.hidden', 'LICENSE', 'README.md', 'index.js', 'lib/log', 'lib/record/r.json', 'package.json'], 'the files: the repository\'s, those four left out')
  for (const f of files(copied)) t.ok(readFileSync(join(copied, f)).equals(readFileSync(join(m, f))), `${f}: byte for byte`)
  t.alike((({ status, pending }) => ({ status, pending }))(JSON.parse(readFileSync(join(copied, 'package.json'), 'utf8'))), { status: 'active', pending: ['an issue'] }, 'its state kept')
  t.absent(existsSync(join(copied, '.git')), 'no .git')
})

test('its line, { modules, thirdParty, unresolved }; its modules/README.md, a link a module, no "our"', (t) => {
  const line = JSON.parse(r.stdout.toString().trim())
  t.alike(Object.keys(line), ['modules', 'thirdParty', 'unresolved'], 'its keys')
  t.alike(line.modules, ['pear-full-square/m'], 'the modules carried')
  t.ok(Number.isInteger(line.thirdParty) && line.thirdParty > 0, 'the third-party code counted: brittle\'s, at least')
  // the module's own all resolved; brittle's, where only what was reached of
  // it is there (a package's bundle, its instance), said
  t.ok(line.unresolved.every(u => /^[^:]+: \S+$/.test(u)) && !line.unresolved.some(u => u.startsWith('pear-full-square/m: ')), 'unresolved: <from>: <name>, none of the module\'s')
  const readme = readFileSync(join(pkg, 'modules', 'README.md'), 'utf8')
  t.ok(readme.includes('- [m](pear-full-square/m/)'), 'a link to the module')
  t.absent(/\bours?\b/i.test(readme), 'no "our", no "ours"')
})

// The handler on a second stand-in package of the same root.
const other = join(root, 'other')
put(other, 'package.json', { type: 'module', modules: ['pear-full-square/m'] })
withDispatcher(other)
const form = (args, flags) => ({ protocol: 'package', action: 'assemble', uri: ['.'], args, flags })

test('the handler: assembled, the outcome first, a module a line; its steps; modules/ written, main.js its dispatcher/main.js', async (t) => {
  const exec = standInExec()
  const said = (await assemble(exec, form([other], { root }))).split('\n')
  t.ok(/^Assembled: .*other, 1 module and \d+ third-party\.$/.test(said[0]), 'the outcome first, counted')
  t.is(said[1], 'Module: pear-full-square/m', 'its module')
  t.alike(exec.entries.map(e => [e.level, e.event]), [['verbose', 'read'], ['verbose', 'closure'], ['verbose', 'assemble'], ['info', 'assembled']], 'its steps, its outcome at info')
  t.ok(existsSync(join(other, 'modules', 'pear-full-square', 'm', 'index.js')), 'its module written')
  t.ok(existsSync(join(other, 'modules', 'third-party.json')) && existsSync(join(other, 'modules', 'README.md')), 'its record and its page')
  t.is(readFileSync(join(other, 'test', 'bags.json'), 'utf8'), '{}\n', 'test/bags.json: no bags, none listed')
  t.is(readFileSync(join(other, 'main.js'), 'utf8'), readFileSync(join(other, 'dispatcher', 'main.js'), 'utf8'), 'main.js: its dispatcher/main.js, copied byte for byte')
})

test('its bags\' index, test/bags.json: each bag\'s name its folders, atomic and composite, a name in two families; written the same at a second run', async (t) => {
  const bagged = join(root, 'bagged')
  put(bagged, 'package.json', { type: 'module', modules: [] })
  withDispatcher(bagged)
  put(bagged, 'test/README.md', '# test/\n')
  put(bagged, 'test/a/atomic/x-units/README.md', '# x-units\n')
  put(bagged, 'test/a/atomic/y-rules/README.md', '# y-rules\n')
  put(bagged, 'test/a/atomic/README.md', '# atomic/\n')
  put(bagged, 'test/a/composite/x-units/members.json', ['y-rules'])
  put(bagged, 'test/a/composite/build.json', ['x-units'])
  put(bagged, 'test/b/atomic/x-units/README.md', '# x-units\n')
  put(bagged, 'test/b/composite/full/members.json', ['x-units'])
  await assemble(standInExec(), form([bagged], { root }))
  const file = join(bagged, 'test', 'bags.json')
  const written = readFileSync(file, 'utf8')
  t.alike(JSON.parse(written), {
    full: ['b/composite/full'],
    'x-units': ['a/atomic/x-units', 'a/composite/x-units', 'b/atomic/x-units'],
    'y-rules': ['a/atomic/y-rules']
  }, 'each name its folders, paths under test/, a file not a bag')
  t.alike(Object.keys(JSON.parse(written)), ['full', 'x-units', 'y-rules'], 'its names sorted')
  t.is(written, JSON.stringify(bagsOf(bagged), null, 2) + '\n', 'bagsOf, as written')
  await assemble(standInExec(), form([bagged], { root }))
  t.is(readFileSync(file, 'utf8'), written, 'a second run: the same')
})

test('its mapping generated: an entry a record, the base\'s protocol folders and its own, its protocol and action from its folder\'s path; written the same at a second run', async (t) => {
  const mapped = join(root, 'mapped')
  put(mapped, 'package.json', { type: 'module', modules: ['pear-full-square/m'], base: 'org/base', owns: ['protocols/own/'] })
  withDispatcher(mapped)
  const rec = { handler: 'pear-full-square/m/act', build: true, runtime: false, input: 'none', output: 'message' }
  // the base's, as its base update brought it; its own, a protocol of two segments
  put(mapped, 'protocols/base/act/README.md', '# base/act\n\nThe base\'s action.\n')
  put(mapped, 'protocols/base/act/action.json', rec)
  put(mapped, 'protocols/own/deep/act/action.json', { ...rec, build: false, runtime: true })
  await assemble(standInExec(), form([mapped], { root }))
  const file = join(mapped, 'handlers', 'mapping', 'mapping.json')
  const written = readFileSync(file, 'utf8')
  const entry = (protocol, flags) => ({ protocol, action: 'act', input: 'none', output: 'message', handler: 'pear-full-square/m/act', ...flags })
  t.alike(JSON.parse(written), { 'base/act': entry('base', { build: true, runtime: false }), 'own/deep/act': entry('own/deep', { build: false, runtime: true }) }, 'an entry a record, keyed on <protocol>/<action>, its fields the record\'s')
  await assemble(standInExec(), form([mapped], { root }))
  t.is(readFileSync(file, 'utf8'), written, 'a second run: the same')
})

test('its mapping refused: an action\'s folder without its record, a malformed record, named, thrown, nothing written; an owned mapping kept as written', async (t) => {
  const mapped = join(root, 'mapped')
  const file = join(mapped, 'handlers', 'mapping', 'mapping.json')
  const written = readFileSync(file, 'utf8')
  put(mapped, 'protocols/own/later/README.md', '# own/later\n\nNo record.\n')
  await t.exception(() => assemble(standInExec(), form([mapped], { root })), /the handler mapping refused: protocols\/own\/later\/action\.json: not there, an action's folder without its record/, 'an action without its record: refused, named')
  put(mapped, 'protocols/own/later/action.json', { handler: 'pear-full-square/m/missing', build: true, runtime: false, input: 'none', output: 'message' })
  await t.exception(() => assemble(standInExec(), form([mapped], { root })), /protocols\/own\/later\/action\.json: its handler, missing, not exported by pear-full-square\/m/, 'a handler not exported: refused, its record named')
  t.is(readFileSync(file, 'utf8'), written, 'nothing written')
  rmSync(join(mapped, 'protocols', 'own', 'later'), { recursive: true })
  const pj = JSON.parse(readFileSync(join(mapped, 'package.json'), 'utf8'))
  put(mapped, 'package.json', { ...pj, owns: [...pj.owns, 'handlers/mapping/'] })
  const own = { 'x/y': { protocol: 'x', action: 'y', input: 'none', output: 'message', handler: 'pear-full-square/m/act', build: true, runtime: false } }
  put(mapped, 'handlers/mapping/mapping.json', own)
  await assemble(standInExec(), form([mapped], { root }))
  t.alike(JSON.parse(readFileSync(file, 'utf8')), own, 'handlers/mapping/ owned: kept as written, its records not read')
  put(mapped, 'handlers/mapping/mapping.json', { 'x/y': {} })
  await t.exception(() => assemble(standInExec(), form([mapped], { root })), /handlers\/mapping\/mapping\.json, x\/y: no protocol/, 'an owned mapping checked alike')
})

test('the handler, a dry run: what it would write, said, nothing written', async (t) => {
  const dry = join(root, 'dry')
  put(dry, 'package.json', { type: 'module', modules: ['pear-full-square/m'] })
  withDispatcher(dry)
  const before = files(dry)
  const said = (await assemble(standInExec(), form([dry], { root, 'dry-run': true }))).split('\n')
  t.ok(said[0].startsWith('Dry run: modules/, 1 module and ') && said[0].endsWith('nothing written.'), 'said')
  t.alike(files(dry), before, 'nothing written')
})

test('the handler\'s boundary: not a package, not a root, not given, no dispatcher/main.js, refused; its mapping refused, thrown, nothing written', async (t) => {
  await t.exception(() => assemble(standInExec(), form([join(root, 'none')], { root })), /Refused: .*none, not a package\./, 'not a package')
  await t.exception(() => assemble(standInExec(), form([other], { root: join(root, 'none') })), /Refused: .*none, not a root\./, 'not a root')
  await t.exception(() => assemble(standInExec(), form([], { root })), /usage: assemble <package folder> \[--root=<folder>\]/, 'no package folder')
  const plain = join(root, 'no-dispatcher')
  put(plain, 'package.json', { type: 'module', modules: [] })
  await t.exception(() => assemble(standInExec(), form([plain], { root })), /Refused: .*no-dispatcher, no dispatcher\/main\.js: its base folders not taken, its base update first\./, 'no dispatcher/main.js')
  t.absent(existsSync(join(plain, 'modules')) || existsSync(join(plain, 'main.js')), 'nothing written')
  const bad = join(root, 'bad')
  put(bad, 'package.json', { type: 'module', modules: [] })
  withDispatcher(bad)
  put(bad, 'protocols/x/y/action.json', {})
  await t.exception(() => assemble(standInExec(), form([bad], { root })), /the handler mapping refused: protocols\/x\/y\/action\.json: no input, output, handler, build, runtime/, 'its mapping refused, its record named')
  t.absent(existsSync(join(bad, 'modules')) || existsSync(join(bad, 'main.js')), 'nothing written')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
