// external/module-push, bundle/module-push: a package's bundle (stand-in.js's
// bundleOf) carrying two platform modules and third-party code, pushed into
// copies of the modules' repositories, git repositories written in a
// stand-in root, through the handler with a stand-in exec. Removed after.
import test, { hook } from 'brittle'
import { rmSync, readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import { modulePush } from '../../index.js'
import { standIn, put, git, bundleOf, standInExec } from '../stand-in.js'

const { root } = standIn('module-push-')
const ONE = { 'package.json': '{"name":"one"}', 'index.js': '// one\n', 'test/a/a.test.js': '// a\n' }
const TWO = { 'package.json': '{"name":"two"}', 'index.js': '// two\n' }
// The modules folder: a copy of each module's repository, committed, what
// is not the repository's beside it (its node_modules, a log): a fresh one
// each test.
let n = 0
function copies () {
  const dir = join(root, `modules-${n++}`)
  for (const [m, files] of [['org/one', ONE], ['org/two', TWO]]) {
    const at = join(dir, m)
    for (const [p, v] of Object.entries(files)) put(at, p, v)
    git(at, 'init', '-q')
    git(at, 'add', '-A')
    git(at, 'commit', '-q', '-m', 'main')
    put(at, 'node_modules/x/index.js', '// installed\n')
    put(at, 'log', 'a run\'s\n')
  }
  return dir
}
const of = (m, files) => Object.fromEntries(Object.entries(files).map(([p, v]) => [`modules/${m}/${p}`, v]))
const bundle = (name, one) => bundleOf(join(root, `${name}.bundle`), { 'package.json': { name: 'pkg' }, 'main.js': '// main\n', ...of('org/one', one), ...of('org/two', TWO), 'modules/node_modules/x/index.js': '// third-party\n' })
const changed = bundle('changed', { 'package.json': '{"name":"one"}', 'index.js': '// one, changed\n', 'lib/new.js': '// new\n' })
const form = (args, flags) => ({ protocol: 'bundle', action: 'module-push', uri: ['.'], args, flags })

test('same or written: each platform module against its copy, a changed one written over it, a file it no longer holds deleted, what is not the repository\'s left out; nothing committed', async (t) => {
  const modules = copies()
  const head = git(join(modules, 'org/one'), 'rev-parse', 'HEAD')
  const exec = standInExec()
  t.alike((await modulePush(exec, form([changed], { modules }))).split('\n'), [
    `Written: 1 of 2 platform modules into their copies in ${modules}, nothing committed.`,
    'Written: org/one, 1 added, 1 changed, 1 removed.',
    'Same: org/two.'
  ], 'the outcome first, a module a line')
  const one = join(modules, 'org/one')
  t.is(readFileSync(join(one, 'index.js'), 'utf8'), '// one, changed\n', 'a changed file written as the bundle holds it')
  t.ok(existsSync(join(one, 'lib/new.js')) && !existsSync(join(one, 'test/a/a.test.js')), 'added, removed')
  t.ok(existsSync(join(one, 'node_modules/x/index.js')) && existsSync(join(one, 'log')) && existsSync(join(one, '.git')), 'what is not the repository\'s left')
  t.absent(existsSync(join(modules, 'node_modules')), 'the third-party code apart')
  t.is(git(one, 'rev-parse', 'HEAD'), head, 'nothing committed')
  t.alike(exec.entries.map(e => e.event), ['read', 'compare', 'write', 'written'], 'its steps, its outcome')
  t.is((await modulePush(standInExec(), form([changed], { modules }))).split('\n')[0], `Same: the 2 platform modules ${changed} carries are their copies in ${modules}.`, 'again: the same')
})

test('dry run: what it would write, said, nothing written', async (t) => {
  const modules = copies()
  t.alike((await modulePush(standInExec(), form([changed], { modules, 'dry-run': true }))).split('\n'), [
    `Dry run: 1 of 2 platform modules to write into their copies in ${modules}, nothing written.`,
    'To write: org/one, 1 added, 1 changed, 1 removed.',
    'Same: org/two.'
  ], 'said')
  t.is(git(join(modules, 'org/one'), 'status', '--porcelain', '--untracked-files=no'), '', 'nothing written')
})

test('the boundary: not a bundle, a module\'s copy missing, or not given: refused, thrown, nothing written', async (t) => {
  const modules = copies()
  rmSync(join(modules, 'org/two'), { recursive: true })
  put(root, 'not-a.bundle', 'text')
  await t.exception(() => modulePush(standInExec(), form([join(root, 'not-a.bundle')], { modules })), /Refused: .*not-a\.bundle, not a bundle\./, 'not a bundle')
  await t.exception(() => modulePush(standInExec(), form([changed], { modules })), /Refused: .*, no copy of org\/two\./, 'a copy missing')
  await t.exception(() => modulePush(standInExec(), form([changed], {})), /usage: module-push <bundle> --modules=<folder>/, 'no modules folder given')
  t.is(readFileSync(join(modules, 'org/one/index.js'), 'utf8'), '// one\n', 'nothing written')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
