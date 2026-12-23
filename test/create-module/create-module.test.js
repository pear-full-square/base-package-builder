// external/create-module, package/create-module: a module set up in a
// stand-in package (its package.json and LICENSE), written in a stand-in
// root, through the handler with a stand-in exec. Removed after.
import test, { hook } from 'brittle'
import { rmSync, readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import { createModule } from '../../index.js'
import { standIn, put, standInExec } from '../stand-in.js'

const { root } = standIn('create-module-')
const LICENSE = 'MIT License\n\nCopyright (c) a stand-in\n'
// The package's folder: a fresh one each test.
let n = 0
function pkg () {
  const dir = join(root, `pkg-${n++}`)
  put(dir, 'package.json', { name: 'pkg', license: 'MIT', modules: ['org/one'], principal: ['org/one'] })
  put(dir, 'LICENSE', LICENSE)
  return dir
}
const form = (args, flags = {}) => ({ protocol: 'package', action: 'create-module', uri: ['.'], args, flags })
const read = (dir, f) => readFileSync(join(dir, f), 'utf8')
const PARTS = ['package.json', 'README.md', 'index.js', 'test/', 'LICENSE'].map(p => `modules/org/two/${p}`)

test('added: a module\'s structure set up, its LICENSE the package\'s, the package naming it once in modules and in principal', async (t) => {
  const dir = pkg()
  const exec = standInExec()
  t.alike((await createModule(exec, form([dir, 'org/two'], { principal: true }))).split('\n'), [
    `Set up: org/two in ${dir}, 7 of 7 added.`,
    ...PARTS.map(p => `Added: ${p}`),
    'Added: package.json\'s modules naming org/two',
    'Added: package.json\'s principal naming org/two'
  ], 'the outcome first, a part a line')
  const at = 'modules/org/two'
  const mj = JSON.parse(read(dir, `${at}/package.json`))
  t.alike([mj.name, mj.type, mj.main, mj.license, mj.status, mj.pending, mj.scripts.test], ['two', 'module', 'index.js', 'MIT', 'planned', [], 'brittle-bare test/*/*.test.js'], 'its package.json, by the module rules, its licence the package\'s')
  t.is(read(dir, `${at}/README.md`), '# two\n\nThe module org/two.\n\n## Links\n\n- [test](test/): The tests of two, a folder each.\n', 'its page, its menu leading to its test/')
  t.ok(existsSync(join(dir, at, 'index.js')) && existsSync(join(dir, at, 'test/README.md')), 'its index.js, its test/ with its page')
  t.is(read(dir, `${at}/LICENSE`), LICENSE, 'its LICENSE a copy of the package\'s')
  const pj = JSON.parse(read(dir, 'package.json'))
  t.alike([pj.modules, pj.principal], [['org/one', 'org/two'], ['org/one', 'org/two']], 'named once, after those there')
  t.alike(exec.entries.map(e => e.event), ['read', 'write', 'added'], 'its steps, its outcome')
})

test('a second run: nothing added, each part said kept', async (t) => {
  const dir = pkg()
  await createModule(standInExec(), form([dir, 'org/two'], { principal: true }))
  const before = read(dir, 'package.json')
  const exec = standInExec()
  t.alike((await createModule(exec, form([dir, 'org/two'], { principal: true }))).split('\n'), [
    `Same: org/two set up in ${dir}, all 7 there, nothing added.`,
    ...PARTS.map(p => `Kept: ${p}`),
    'Kept: package.json\'s modules naming org/two',
    'Kept: package.json\'s principal naming org/two'
  ], 'said kept')
  t.is(read(dir, 'package.json'), before, 'the package\'s package.json as it was')
  t.alike(exec.entries.map(e => e.event), ['read', 'same'], 'nothing written')
})

test('what is there kept: a part there kept as it is, only what is missing added; no principal without --principal', async (t) => {
  const dir = pkg()
  put(dir, 'modules/org/one/README.md', '# one\n\nIts own page.\n')
  put(dir, 'modules/org/one/test/a/a.test.js', '// a\n')
  t.alike((await createModule(standInExec(), form([dir, 'org/one']))).split('\n'), [
    `Set up: org/one in ${dir}, 3 of 6 added.`,
    'Added: modules/org/one/package.json',
    'Kept: modules/org/one/README.md',
    'Added: modules/org/one/index.js',
    'Kept: modules/org/one/test/',
    'Added: modules/org/one/LICENSE',
    'Kept: package.json\'s modules naming org/one'
  ], 'kept and added, said')
  t.is(read(dir, 'modules/org/one/README.md'), '# one\n\nIts own page.\n', 'its page kept as it is')
  t.absent(existsSync(join(dir, 'modules/org/one/test/README.md')), 'its test/ kept as it is')
  const other = join(root, `pkg-${n++}`)
  put(other, 'package.json', { name: 'pkg' })
  put(other, 'LICENSE', LICENSE)
  await createModule(standInExec(), form([other, 'org/two']))
  t.alike(JSON.parse(read(other, 'package.json')), { name: 'pkg', modules: ['org/two'] }, 'named in modules, no principal')
})

test('dry run: what it would add, said, nothing written', async (t) => {
  const dir = pkg()
  const before = read(dir, 'package.json')
  t.alike((await createModule(standInExec(), form([dir, 'org/two'], { 'dry-run': true }))).split('\n'), [
    `Dry run: org/two in ${dir}, 6 of 6 to add, nothing written.`,
    ...PARTS.map(p => `To add: ${p}`),
    'To add: package.json\'s modules naming org/two'
  ], 'said')
  t.absent(existsSync(join(dir, 'modules')), 'no module written')
  t.is(read(dir, 'package.json'), before, 'the package\'s package.json as it was')
})

test('the boundary: not a package with its LICENSE, a name not <org>/<module>, or not given: refused, thrown, nothing written', async (t) => {
  const dir = pkg()
  const bare = join(root, `pkg-${n++}`)
  put(bare, 'package.json', { name: 'pkg' })
  await t.exception(() => createModule(standInExec(), form([join(root, 'nowhere'), 'org/two'])), /Refused: .*nowhere, not a package with its LICENSE\./, 'not a package')
  await t.exception(() => createModule(standInExec(), form([bare, 'org/two'])), /Refused: .*, not a package with its LICENSE\./, 'no LICENSE')
  await t.exception(() => createModule(standInExec(), form([dir, 'two'])), /^Error: Refused: two, not <org>\/<module>\.$/, 'a name not <org>/<module>')
  await t.exception(() => createModule(standInExec(), form([dir])), /^Error: usage: create-module <package folder> <org>\/<module> \[--principal\]$/, 'not given')
  t.absent(existsSync(join(dir, 'modules')) || existsSync(join(bare, 'modules')), 'nothing written')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
