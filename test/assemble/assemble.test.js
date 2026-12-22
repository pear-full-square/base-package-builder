// package-assemble.js's copy of a module, on a stand-in package in a
// stand-in root (stand-in.js): the module its repository as is, its
// package.json's state, LICENSE, a page and a dotfile included, a record/
// and a log below its top too; its git store, an installed node_modules/,
// a run's record/ and log at its top left out; its line. And the handler,
// package/assemble, with a stand-in exec (stand-in.js): its answer and
// steps, its main.js its dispatcher/main.js copied, a dry run, its
// boundary, a package without its dispatcher and its mapping refused.
// Each stand-in package its dispatcher/, as its base update gives it.
// Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync, existsSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import os from 'bare-os'
import { walk } from '../../lib/walk.js'
import { assemble } from '../../index.js'
import { standIn, put, platform, standInExec, withDispatcher } from '../stand-in.js'

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const { root } = standIn('assemble-')
const m = join(root, 'pear-full-square', 'm')
const pkg = join(root, 'stand-in')
put(root, 'package.json', { workspaces: ['pear-full-square/m'], assemble: { platforms: [platform] } })
put(m, 'package.json', { name: 'm', type: 'module', main: 'index.js', status: 'active', pending: ['an issue'] })
put(m, 'index.js', "import fs from 'bare-fs'\nexport default fs\n")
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
  t.is(readFileSync(join(other, 'main.js'), 'utf8'), readFileSync(join(other, 'dispatcher', 'main.js'), 'utf8'), 'main.js: its dispatcher/main.js, copied byte for byte')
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
  put(bad, 'handlers/mapping/mapping.json', { 'x/y': {} })
  await t.exception(() => assemble(standInExec(), form([bad], { root })), /the handler mapping refused: handlers\/mapping\/mapping\.json, x\/y: no protocol/, 'its mapping refused')
  t.absent(existsSync(join(bad, 'modules')) || existsSync(join(bad, 'main.js')), 'nothing written')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
