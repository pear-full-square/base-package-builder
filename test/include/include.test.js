// lib/include.js, the include file, on a stand-in package in a stand-in
// root (stand-in.js): a module of the root's it carries (a handler using a
// third-party module with a native addon, bare-os, and a unit test of its
// own), its action's record naming the handler, the test module it
// carries with the test protocol (stand-in.js), a test of its own and its
// modules' unit tests, records each, a run.js, a file in example/ and one
// deeper; assembled by package/assemble, which writes its mapping and its
// include.js, then bundled by package/bundle, packed from it,
// the running platform its host. Its include file: every own .js file
// imported, sorted; the same at a second run, byte for byte. Its bundle:
// what main.js imports by a computed path loading from it (the handler,
// the tests, run.js). Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { spawnSync } from 'bare-subprocess'
import os from 'bare-os'
import Bundle from 'bare-bundle'
import { assemble, bundle } from '../../index.js'
import { INCLUDE, includeOf } from '../../lib/include.js'
import { standIn, put, platform, standInExec, withDispatcher, withTestProtocol, TEST_MODULE } from '../stand-in.js'

const { root } = standIn('include-')
const m = join(root, 'pear-full-square', 'm')
const pkg = join(root, 'haiccing', 'stand-in')
const out = join(root, 'sources')
put(root, 'package.json', { workspaces: ['pear-full-square/m'], assemble: { platforms: [platform] } })
put(m, 'package.json', { name: 'm', type: 'module', main: 'index.js' })
put(m, 'index.js', "import os from 'bare-os'\nexport async function where () { return `On ${os.platform()}.` }\n")
put(m, 'test/own/own.test.js', "import test from 'brittle'\ntest('the module\\'s own', (t) => { t.pass() })\n")
put(pkg, 'package.json', { name: 'stand-in', type: 'module', modules: ['pear-full-square/m', TEST_MODULE] })
withTestProtocol(root, withDispatcher(pkg))
put(pkg, 'protocols/x/where/action.json', { handler: 'pear-full-square/m/where', build: true, runtime: false, input: 'none', output: 'message' })
// its own test and its modules' unit tests, test/<family>/atomic/<bag>/<test>.json,
// brittle by path from the package's modules/node_modules
const brittle = ['..', '..', '..', '..', 'modules', 'node_modules', 'brittle', 'index.js'].join('/')
put(pkg, 'test/stand-in/atomic/own/own.json', { handler: `${TEST_MODULE}/script`, input: { file: 'test/stand-in/atomic/own/own.test.js' } })
put(pkg, 'test/stand-in/atomic/own/own.test.js', `import test from '${brittle}'\ntest('its own', (t) => { t.pass() })\n`)
put(pkg, 'test/stand-in/atomic/own/units.json', { handler: `${TEST_MODULE}/units`, input: {} })
put(pkg, 'run.js', "console.log('run.js ran')\n")
put(pkg, 'lib/deeper/a.js', 'export default 1\n')
put(pkg, 'example/hello/index.js', "import nowhere from './nowhere.js'\n")

const assembleIt = () => assemble(standInExec(), { protocol: 'package', action: 'assemble', uri: ['.'], args: [pkg], flags: { root } })
await assembleIt()
const first = readFileSync(join(pkg, INCLUDE))
const imported = first.toString().split('\n').filter(l => l.startsWith('import ')).map(l => /^import '\.\/(.+)'$/.exec(l)?.[1])

test('written by package/assemble: an import a line for every own .js file, sorted', (t) => {
  t.ok(imported.every(Boolean), 'each line an import of a path from the root')
  t.alike(imported, [...imported].sort(), 'sorted')
  for (const p of ['main.js', 'run.js', 'lib/deeper/a.js', 'test/stand-in/atomic/own/own.test.js', 'modules/pear-full-square/m/index.js', 'modules/pear-full-square/m/test/own/own.test.js']) t.ok(imported.includes(p), `${p}: imported`)
  t.absent(imported.some(p => p.startsWith('example/')), 'example/: not imported')
  t.absent(imported.some(p => p.startsWith('modules/node_modules/')), 'modules/node_modules/: not imported')
  t.absent(imported.includes(INCLUDE), 'itself: not imported')
  t.absent(imported.includes('dispatcher/main.js'), 'the fixed main.js\'s source: not imported, its copy main.js is')
})

test('a second run: written the same, byte for byte', async (t) => {
  await assembleIt()
  t.ok(readFileSync(join(pkg, INCLUDE)).equals(first), 'package/assemble again: the same')
  t.is(includeOf(pkg), first.toString(), 'includeOf: the same')
})

test('packed from it: the bundle\'s main main.js, include.js in it; what main.js imports by a computed path loading from the bundle', async (t) => {
  await bundle(standInExec(), { protocol: 'package', action: 'bundle', uri: ['.'], args: [pkg], flags: { root, out, hosts: platform } })
  const file = join(out, 'haiccing', 'stand-in.bundle')
  const b = Bundle.from(readFileSync(file))
  t.is(b.main, '/main.js', 'its main, main.js')
  t.ok(b.exists('/include.js') && b.exists('/dispatcher/main.js'), 'include.js and dispatcher/main.js in it')
  const run = (...args) => spawnSync(os.execPath(), [file, ...args], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
  const lines = r => r.stdout.toString().split('\n').filter(Boolean)
  let r = run('x/where')
  const answer = JSON.parse(lines(r).at(-1))
  t.alike([r.status, answer.ok, answer.message], [0, true, `On ${os.platform()}.`], 'the handler: loaded from the bundle, its third-party module\'s addon too')
  r = run('/test/stand-in/atomic/own/own')
  t.is(r.status, 0, 'a test of its own: loaded from the bundle, passed')
  t.ok(lines(r).some(l => l.startsWith('ok 1 - its own')), 'its test ran')
  r = run('/test/stand-in/atomic/own/units/pear-full-square/m')
  t.is(r.status, 0, 'a carried module\'s unit tests: loaded from the bundle, passed')
  t.ok(lines(r).some(l => l.startsWith('ok 1 - the module\'s own')), 'its test ran')
  r = run('/run')
  t.alike([r.status, lines(r)], [0, ['run.js ran']], 'run.js: loaded from the bundle')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
