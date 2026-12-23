// external/base-push, bundle/base-push: a package's bundle (stand-in.js's
// bundleOf) pushed into a copy of its direct base's repository, a git
// repository written in a stand-in root, through the handler with a
// stand-in exec. Removed after.
import test, { hook } from 'brittle'
import { rmSync, readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import { basePush } from '../../index.js'
import { standIn, put, git, bundleOf, standInExec } from '../stand-in.js'

const { root } = standIn('base-push-')
const PJ = { name: 'base-own', base: 'haiccing/base-package-builder', owns: ['handlers/mapping/', 'test/package-builder/atomic/pre-release/'] }
const BASE = {
  'package.json': { name: 'base-package-builder', owns: ['handlers/', 'test/', 'howto/'] },
  'README.md': '# base-package-builder\n',
  'handlers/README.md': '# handlers/\n',
  'handlers/mapping/mapping.json': '{"builder":true}',
  'test/run.js': '// runner\n',
  'test/package-builder/atomic/documentation/info/run.js': '// info\n',
  'test/package-builder/atomic/pre-release/pre-release/run.js': '// its own\n',
  'howto/README.md': '# howto/\n'
}
// A copy of the base's repository, committed: a fresh one each test.
let n = 0
function baseCopy () {
  const dir = join(root, `base-${n++}`)
  for (const [p, v] of Object.entries(BASE)) put(dir, p, v)
  git(dir, 'init', '-q')
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'base')
  return dir
}
const OURS = {
  'package.json': PJ,
  'README.md': '# base-own\n',
  'main.js': '// generated\n',
  'handlers/README.md': '# handlers/, changed\n',
  'handlers/mapping/mapping.json': '{"own":true}',
  'test/package-builder/atomic/documentation/info/run.js': '// info\n',
  'test/package-builder/atomic/documentation/new/run.js': '// new\n',
  'test/package-builder/atomic/pre-release/own/run.js': '// own\n',
  'modules/pear-full-square/m/index.js': '// m\n'
}
const bundle = bundleOf(join(root, 'ours.bundle'), OURS)
const form = (args, flags) => ({ protocol: 'bundle', action: 'base-push', uri: ['.'], args, flags })
const read = (dir, p) => readFileSync(join(dir, p), 'utf8')

test('written: the base folders the release carries, a line a file; a folder it does not carry left as it is, the owned subfolders kept on both sides; nothing committed', async (t) => {
  const base = baseCopy()
  const head = git(base, 'rev-parse', 'HEAD')
  const exec = standInExec()
  t.alike((await basePush(exec, form([bundle], { base }))).split('\n'), [
    `Written: 3 files into ${base}, from ${bundle}, nothing committed.`,
    'Added: test/package-builder/atomic/documentation/new/run.js',
    'Changed: handlers/README.md',
    'Removed: test/run.js'
  ], 'the outcome first, a file a line')
  t.is(read(base, 'handlers/README.md'), '# handlers/, changed\n', 'a changed file written as the bundle holds it')
  t.is(read(base, 'test/package-builder/atomic/documentation/new/run.js'), '// new\n', 'an added one written')
  t.absent(existsSync(join(base, 'test/run.js')), 'a removed one deleted')
  t.is(read(base, 'howto/README.md'), '# howto/\n', 'a folder the release does not carry: as it was')
  t.is(read(base, 'handlers/mapping/mapping.json'), '{"builder":true}', 'an owned subfolder: the base\'s kept')
  t.ok(existsSync(join(base, 'test/package-builder/atomic/pre-release/pre-release/run.js')) && !existsSync(join(base, 'test/package-builder/atomic/pre-release/own')), 'the package\'s own not pushed')
  t.is(read(base, 'README.md'), '# base-package-builder\n', 'the root: the base\'s')
  t.absent(existsSync(join(base, 'modules')), 'modules/: apart')
  t.is(git(base, 'rev-parse', 'HEAD'), head, 'nothing committed')
  t.alike(exec.entries.map(e => e.event), ['read', 'compare', 'write', 'written'], 'its steps, its outcome')
})

test('the same: nothing to write', async (t) => {
  const base = baseCopy()
  await basePush(standInExec(), form([bundle], { base }))
  t.is(await basePush(standInExec(), form([bundle], { base })), `Same: nothing to write, the base folders ${bundle} carries are ${base}'s.`, 'pushed again: nothing')
})

test('dry run: what it would write, said, nothing written', async (t) => {
  const base = baseCopy()
  const said = (await basePush(standInExec(), form([bundle], { base, 'dry-run': true }))).split('\n')
  t.is(said[0], `Dry run: 3 files to write into ${base}, from ${bundle}, nothing written.`, 'said')
  t.alike(said.slice(1), ['Added: test/package-builder/atomic/documentation/new/run.js', 'Changed: handlers/README.md', 'Removed: test/run.js'], 'each file')
  t.is(git(base, 'status', '--porcelain'), '', 'nothing written')
})

test('the boundary: not a bundle, a base not the one named, or not given: refused, thrown, nothing written', async (t) => {
  const base = baseCopy()
  const other = join(root, 'other')
  put(other, 'package.json', { name: 'base-other' })
  put(root, 'not-a.bundle', 'text')
  await t.exception(() => basePush(standInExec(), form([join(root, 'not-a.bundle')], { base })), /Refused: .*not a package's bundle/, 'not a bundle')
  await t.exception(() => basePush(standInExec(), form([bundle], { base: other })), /Refused: .*other, not a folder holding haiccing\/base-package-builder\./, 'another repository')
  await t.exception(() => basePush(standInExec(), form([bundle], {})), /usage: base-push <bundle> --base=<folder>/, 'no base given')
  t.is(git(base, 'status', '--porcelain'), '', 'nothing written')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
