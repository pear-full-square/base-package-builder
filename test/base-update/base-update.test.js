// external/base-update, package/base-update: a package's folder brought up
// to its base's repository in sources, both written in a stand-in root,
// through the handler with a stand-in exec. Removed after.
import test, { hook } from 'brittle'
import { rmSync, readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import { baseUpdate } from '../../index.js'
import { standIn, put, standInExec } from '../stand-in.js'

const { root } = standIn('base-update-')
const PJ = { name: 'base-own', base: 'haiccing/base-package-builder', owns: ['handlers/mapping/', 'test/package-builder/atomic/pre-release/', 'protocols/cpi/', 'retired/own/'] }

// The base's repository in sources, a .git aside.
const base = join(root, 'sources', 'base-package-builder')
const BASE = {
  'package.json': { name: 'base-package-builder', owns: ['handlers/', 'test/', 'howto/'] },
  'README.md': '# base-package-builder\n',
  'handlers/README.md': '# handlers/, moved on\n',
  'handlers/mapping/mapping.json': '{"builder":true}',
  'test/run.js': '// runner\n',
  'test/package-builder/atomic/documentation/info/run.js': '// info\n',
  'test/package-builder/atomic/documentation/new/run.js': '// new\n',
  'test/package-builder/atomic/pre-release/pre-release/run.js': '// its own\n',
  'howto/README.md': '# howto/\n',
  '.git/HEAD': 'ref: refs/heads/main\n'
}
for (const [p, v] of Object.entries(BASE)) put(base, p, v)

// The package's folder: a fresh one each test, with extra files given.
let n = 0
function pkg (extra = {}) {
  const dir = join(root, `own-${n++}`)
  const files = {
    'package.json': PJ,
    'README.md': '# base-own\n',
    'handlers/README.md': '# handlers/\n',
    'handlers/mapping/mapping.json': '{"own":true}',
    'test/run.js': '// runner\n',
    'test/package-builder/atomic/documentation/info/run.js': '// info\n',
    'test/package-builder/atomic/documentation/gone.md': 'gone\n',
    'test/package-builder/atomic/pre-release/own/run.js': '// own\n',
    'protocols/cpi/README.md': '# cpi\n',
    'modules/pear-full-square/m/index.js': '// m\n',
    ...extra
  }
  for (const [p, v] of Object.entries(files)) put(dir, p, v)
  return dir
}
const form = (args, flags) => ({ protocol: 'bundle', action: 'base-update', uri: ['.'], args, flags })
const read = (dir, p) => readFileSync(join(dir, p), 'utf8')

test('differs: the base folders written into the package where they differ, a line a file; the owned subfolders, the root and modules/ kept', async (t) => {
  const dir = pkg()
  const exec = standInExec()
  t.alike((await baseUpdate(exec, form([dir], { base }))).split('\n'), [
    `Differs: 4 files written into ${dir}, from ${base}.`,
    'Added: howto/README.md',
    'Added: test/package-builder/atomic/documentation/new/run.js',
    'Changed: handlers/README.md',
    'Removed: test/package-builder/atomic/documentation/gone.md'
  ], 'the outcome first, a file a line')
  t.is(read(dir, 'handlers/README.md'), '# handlers/, moved on\n', 'a file that differs written as the base holds it')
  t.ok(existsSync(join(dir, 'howto/README.md')) && !existsSync(join(dir, 'test/package-builder/atomic/documentation/gone.md')), 'added, removed')
  t.is(read(dir, 'handlers/mapping/mapping.json'), '{"own":true}', 'an owned subfolder: the package\'s kept')
  t.ok(existsSync(join(dir, 'test/package-builder/atomic/pre-release/own/run.js')) && !existsSync(join(dir, 'test/package-builder/atomic/pre-release/pre-release')), 'the base\'s hidden folder not taken')
  t.is(read(dir, 'README.md'), '# base-own\n', 'the root: the package\'s')
  t.is(read(dir, 'modules/pear-full-square/m/index.js'), '// m\n', 'modules/: apart')
  t.absent(existsSync(join(dir, '.git')), 'the base\'s .git aside')
  t.alike(exec.entries.map(e => e.event), ['read', 'compare', 'write', 'differs'], 'its steps, its outcome')
})

test('a base folder the base removed: removed from the package, its owned subfolders and the package\'s owned folders kept', async (t) => {
  const dir = pkg({ 'retired/README.md': '# retired/\n', 'retired/sub/run.js': '// sub\n', 'retired/own/run.js': '// own\n' })
  t.alike((await baseUpdate(standInExec(), form([dir], { base }))).split('\n'), [
    `Differs: 6 files written into ${dir}, from ${base}.`,
    'Added: howto/README.md',
    'Added: test/package-builder/atomic/documentation/new/run.js',
    'Changed: handlers/README.md',
    'Removed: retired/README.md',
    'Removed: retired/sub/run.js',
    'Removed: test/package-builder/atomic/documentation/gone.md'
  ], 'the removed folder\'s files, a line a file')
  t.absent(existsSync(join(dir, 'retired/README.md')) || existsSync(join(dir, 'retired/sub/run.js')), 'the base folder removed')
  t.is(read(dir, 'retired/own/run.js'), '// own\n', 'its owned subfolder: kept')
  t.is(read(dir, 'protocols/cpi/README.md'), '# cpi\n', 'a folder the package owns, the base without it: kept')
})

test('the same: nothing written', async (t) => {
  const dir = pkg()
  await baseUpdate(standInExec(), form([dir], { base }))
  t.is(await baseUpdate(standInExec(), form([dir], { base })), `Same: the base folders of ${dir} are ${base}'s.`, 'updated again: the same')
})

test('dry run: what it would write, said, nothing written', async (t) => {
  const dir = pkg()
  const said = (await baseUpdate(standInExec(), form([dir], { base, 'dry-run': true }))).split('\n')
  t.is(said[0], `Dry run: differs, 4 files to write into ${dir}, from ${base}, nothing written.`, 'said')
  t.is(said.length, 5, 'each file')
  t.ok(existsSync(join(dir, 'test/package-builder/atomic/documentation/gone.md')) && read(dir, 'handlers/README.md') === '# handlers/\n', 'nothing written')
})

test('the boundary: not a package naming a base, a base not the one named, or not given: refused, thrown, nothing written', async (t) => {
  const dir = pkg()
  const other = join(root, 'other')
  put(other, 'package.json', { name: 'base-other' })
  const plain = join(root, 'plain')
  put(plain, 'package.json', { name: 'plain' })
  await t.exception(() => baseUpdate(standInExec(), form([plain], { base })), /Refused: .*plain, not a package naming its base\./, 'no base named')
  await t.exception(() => baseUpdate(standInExec(), form([join(root, 'nowhere')], { base })), /not a package naming its base/, 'not a package')
  await t.exception(() => baseUpdate(standInExec(), form([dir], { base: other })), /Refused: .*other, not a folder holding haiccing\/base-package-builder\./, 'another repository')
  await t.exception(() => baseUpdate(standInExec(), form([dir], {})), /usage: base-update <package folder> --base=<folder>/, 'no base given')
  t.ok(existsSync(join(dir, 'test/package-builder/atomic/documentation/gone.md')), 'nothing written')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
