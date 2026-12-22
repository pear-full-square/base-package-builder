// external/module-update, package/module-update: a package's folder carrying
// two platform modules and third-party code, brought up to the modules'
// repositories in sources, both written in a stand-in root, through the
// handler with a stand-in exec. Removed after.
import test, { hook } from 'brittle'
import { rmSync, readFileSync, existsSync, chmodSync, statSync } from 'bare-fs'
import { join } from 'bare-path'
import { moduleUpdate } from '../../index.js'
import { standIn, put, standInExec } from '../stand-in.js'

const { root } = standIn('module-update-')
const ONE = { 'package.json': '{"name":"one"}', 'index.js': '// one\n', 'test/a/a.test.js': '// a\n' }
const TWO = { 'package.json': '{"name":"two"}', 'index.js': '// two\n' }

// The modules' repositories in sources: one moved on, its exec bit and a
// file of its own; each its .git, what is not the repository's.
const sources = join(root, 'sources')
function repos (one) {
  for (const [m, files] of [['org/one', one], ['org/two', TWO]]) {
    const at = join(sources, m)
    rmSync(at, { recursive: true, force: true })
    for (const [p, v] of Object.entries(files)) put(at, p, v)
    put(at, '.git/HEAD', 'ref: refs/heads/main\n')
  }
}
const MOVED = { ...ONE, 'index.js': '// one, moved on\n', 'run.sh': '# run\n' }
// The package's folder: a fresh one each test.
let n = 0
function pkg () {
  const dir = join(root, `pkg-${n++}`)
  put(dir, 'package.json', { name: 'pkg' })
  for (const [m, files] of [['org/one', { ...ONE, 'old.js': '// gone\n' }], ['org/two', TWO]]) for (const [p, v] of Object.entries(files)) put(join(dir, 'modules', m), p, v)
  put(dir, 'modules/org/one/node_modules/x/index.js', '// installed\n')
  put(dir, 'modules/node_modules/x/index.js', '// third-party\n')
  return dir
}
const form = (args, flags) => ({ protocol: 'bundle', action: 'module-update', uri: ['.'], args, flags })

test('differs or the same: a module that differs replaced whole by its repository, but its .git; what is not the repository\'s left', async (t) => {
  repos(MOVED)
  chmodSync(join(sources, 'org/one/run.sh'), 0o755)
  const dir = pkg()
  const exec = standInExec()
  t.alike((await moduleUpdate(exec, form([dir], { modules: sources }))).split('\n'), [
    `Differs: 1 of 2 platform modules replaced by their repositories in ${sources}.`,
    'Replaced: org/one, 3 files differ.'
  ], 'the outcome first, a module a line')
  const one = join(dir, 'modules/org/one')
  t.is(readFileSync(join(one, 'index.js'), 'utf8'), '// one, moved on\n', 'its repository\'s file')
  t.ok(existsSync(join(one, 'run.sh')) && (statSync(join(one, 'run.sh')).mode & 0o111) !== 0, 'its file, its exec bit')
  t.absent(existsSync(join(one, 'old.js')), 'a file the repository has not: gone')
  t.absent(existsSync(join(one, '.git')), 'its .git not copied')
  t.ok(existsSync(join(one, 'node_modules/x/index.js')) && existsSync(join(dir, 'modules/node_modules/x/index.js')), 'what is not the repository\'s, the third-party code: left')
  t.alike(exec.entries.map(e => e.event), ['read', 'compare', 'write', 'differs'], 'its steps, its outcome')
  t.is(await moduleUpdate(standInExec(), form([dir], { modules: sources })), `Same: the 2 platform modules of ${dir} are their repositories in ${sources}.`, 'again: the same')
})

test('a module whose test files differ: stopped, thrown, nothing written', async (t) => {
  repos({ ...MOVED, 'test/b/b.test.js': '// b\n' })
  const dir = pkg()
  await t.exception(() => moduleUpdate(standInExec(), form([dir], { modules: sources })), /^Error: Stopped: org\/one, a file added or removed under its test\/: the package's tests need a task of their own first; nothing written\.$/, 'stopped, named')
  t.is(readFileSync(join(dir, 'modules/org/one/index.js'), 'utf8'), '// one\n', 'nothing written')
})

test('dry run: what would change, said, nothing written', async (t) => {
  repos(MOVED)
  const dir = pkg()
  t.alike((await moduleUpdate(standInExec(), form([dir], { modules: sources, 'dry-run': true }))).split('\n'), [
    `Dry run: differs, 1 of 2 platform modules to replace by their repositories in ${sources}, nothing written.`,
    'To replace: org/one, 3 files differ.'
  ], 'said')
  t.ok(existsSync(join(dir, 'modules/org/one/old.js')), 'nothing written')
})

test('the boundary: not a package, a module\'s repository missing, or not given: refused, thrown', async (t) => {
  repos(MOVED)
  const dir = pkg()
  put(dir, 'modules/org/three/index.js', '// three\n')
  await t.exception(() => moduleUpdate(standInExec(), form([join(root, 'nowhere')], { modules: sources })), /Refused: .*nowhere, not a package\./, 'not a package')
  await t.exception(() => moduleUpdate(standInExec(), form([dir], { modules: sources })), /Refused: .*sources, no repository of org\/three\./, 'a repository missing')
  await t.exception(() => moduleUpdate(standInExec(), form([dir], {})), /usage: module-update <package folder> --modules=<folder>/, 'no modules folder given')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
