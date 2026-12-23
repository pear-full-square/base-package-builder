// external/test, package/test: stand-in packages in a stand-in root
// (stand-in.js), pre-released into a sources folder of its own through the
// handler with a stand-in exec, in a process of its own (handler.js: the
// unit lines of the runs it starts kept off this test's output), the
// running platform the host:
// haiccing/ok, its full composite a bag of one test that passes;
// haiccing/fails, one that fails; haiccing/bad, an action's record
// malformed; each carrying the test module, the test protocol's folders
// as its base update gives them (stand-in.js). Its answer and steps, its
// report written then current, --force, a run not passed, a dry run, its
// boundary. Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import os from 'bare-os'
import { standIn, put, platform, withDispatcher, withTestProtocol, TEST_MODULE } from '../stand-in.js'

const driver = fileURLToPath(new URL('handler.js', import.meta.url))
const { root } = standIn('test-')
const out = join(root, 'sources')
// each its own test, test/<family>/atomic/<bag>/<test>.json, a script
// record, its file beside it, brittle by path from the package's
// modules/node_modules; its full composite the bag
const brittle = ['..', '..', '..', '..', 'modules', 'node_modules', 'brittle', 'index.js'].join('/')
// a stand-in package carrying the test module, its dispatcher/ and the test protocol's folders
const standInPackage = name => {
  put(root, `haiccing/${name}/package.json`, { name, type: 'module', modules: [TEST_MODULE] })
  withTestProtocol(root, withDispatcher(join(root, 'haiccing', name)))
}
for (const [name, assert] of [['ok', 't.pass()'], ['fails', "t.fail('it fails')"]]) {
  standInPackage(name)
  put(root, `haiccing/${name}/test/${name}/composite/full/members.json`, { bags: ['own'] })
  put(root, `haiccing/${name}/test/${name}/atomic/own/own.json`, { handler: `${TEST_MODULE}/script`, input: { file: `test/${name}/atomic/own/own.test.js` } })
  put(root, `haiccing/${name}/test/${name}/atomic/own/own.test.js`, `import test from '${brittle}'\ntest('its own', (t) => { ${assert} })\n`)
}
standInPackage('bad')
put(root, 'haiccing/bad/protocols/x/y/action.json', {})
const folder = name => join(root, 'haiccing', name)
const form = (args, flags = {}) => ({ protocol: 'package', action: 'test', uri: ['.'], args, flags: { root, out, hosts: platform, ...flags } })
// The handler run on a form, in its own process: { answer, entries }; what
// it threw, thrown here.
function preRelease (f) {
  const r = spawnSync(os.execPath(), [driver, JSON.stringify(f)], { stdio: ['ignore', 'pipe', 'pipe'] })
  const said = JSON.parse(r.stdout.toString().trim().split('\n').at(-1))
  if (said.error) throw new Error(said.error)
  return said
}
const run = (names, flags) => preRelease(form(names.map(folder), flags))
const entryOf = name => JSON.parse(readFileSync(join(out, 'haiccing', 'manifest.json'), 'utf8')).packages[`haiccing/${name}`]

test('written: its full composite run from its bundle, its report passed, its content the manifest entry\'s; its steps', (t) => {
  const { answer, entries } = run(['ok'])
  t.alike(answer.split('\n'), ['Pre-released: 1 package, passed.', 'haiccing/ok: written, passed.'], 'the outcome first, a line a package')
  const report = JSON.parse(readFileSync(join(folder('ok'), 'test-reports', 'full', 'full.json'), 'utf8'))
  t.ok(report.ok, 'its report: passed')
  t.is(report.content, entryOf('ok').content, 'its content the manifest entry\'s')
  t.alike(entries.map(e => [e.level, e.event]), [['verbose', 'read'], ['verbose', 'package'], ['info', 'passed']], 'its steps, its outcome at info')
})

test('again: current, nothing run; --force: written again', (t) => {
  t.is(run(['ok']).answer.split('\n')[1], 'haiccing/ok: current, passed.', 'current')
  t.is(run(['ok'], { force: true }).answer.split('\n')[1], 'haiccing/ok: written, passed.', '--force: written')
})

test('a run not passed: its answer message as it is, a line each named by the package, logged at error; written, not passed', (t) => {
  const { answer, entries } = run(['ok', 'fails'])
  const said = answer.split('\n')
  t.is(said[0], 'Pre-released: 2 packages, 1 not passed.', 'the outcome first')
  t.is(said[1], 'haiccing/ok: current, passed.', 'the one current')
  t.is(said[2], 'haiccing/fails: written, not passed.', 'the other written, not passed')
  t.is(said[3], 'haiccing/fails: test/run-bag full: Failed: test/run-bag full, 1 of 1 unit.', 'its answer message\'s first line')
  t.ok(said[4].startsWith('haiccing/fails: fails/atomic/own/own: its own'), 'its failure line')
  t.alike(entries.filter(e => e.level === 'error').map(e => e.line), said.slice(3), 'logged at error, the same lines')
  t.absent(JSON.parse(readFileSync(join(folder('fails'), 'test-reports', 'full', 'full.json'), 'utf8')).ok, 'its report: not passed')
})

test('a dry run: what it would do, said, nothing written', (t) => {
  const dry = join(root, 'dry')
  put(root, 'dry/package.json', { name: 'dry', type: 'module', modules: [] })
  withDispatcher(dry)
  t.alike(preRelease(form([dry], { 'dry-run': true })).answer.split('\n'), [`Dry run: 1 package to assemble and bundle into ${out}, each full composite run from its bundle unless its report is current, nothing written.`, `Package: ${root.split('/').pop()}/dry`], 'said, its organisation its folder\'s')
  t.absent(existsSync(join(dry, 'modules')) || existsSync(join(dry, 'main.js')), 'nothing written')
})

test('its boundary: not a package, not a root, none given, refused; a mapping refused by its assembly, thrown, nothing written', (t) => {
  t.exception(() => run(['none']), /Refused: .*none, not a package\./, 'not a package')
  t.exception(() => preRelease(form([folder('ok')], { root: join(root, 'none') })), /Refused: .*none, not a root\./, 'not a root')
  t.exception(() => preRelease(form([])), /usage: test <package folder>\.\.\./, 'none given')
  t.exception(() => run(['bad']), /^Error: the handler mapping refused: protocols\/x\/y\/action\.json: no input/, 'its mapping refused, an action\'s record named')
  t.absent(existsSync(join(folder('bad'), 'modules')), 'its modules/ not written')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
