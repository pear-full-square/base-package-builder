// The folders and their owners (lib/generic.js): a package's named folders
// and their owners down a base chain, and the base folders a package
// pushes and takes, on stand-ins in a stand-in root (stand-in.js): a
// builder package, a base on it, a package on that base. Removed after.
import test, { hook } from 'brittle'
import { rmSync, existsSync, mkdirSync } from 'bare-fs'
import { join } from 'bare-path'
import { chainOf, holdsBase, ownerOf, ownersOf, filesOf, inBase, changes, hidden, writeChanges } from '../../index.js'
import { standIn, put } from '../stand-in.js'

const { root } = standIn('generic-')

// The three package.json's, the builder declaring its top folders, the
// base hiding the builder's protocols/, the package its own subfolders.
const BUILDER = { name: 'base-package-builder', owns: ['handlers/', 'protocols/', 'test/', 'test-reports/'] }
const BASE = { name: 'base-middle', base: 'haiccing/base-package-builder', owns: ['protocols/'] }
const PKG = { name: 'base-own', base: 'haiccing/base-middle', owns: ['handlers/mapping/', 'protocols/cpi/', 'test/package-builder/atomic/pre-release/', 'test-reports/full/'] }
const PJS = { 'haiccing/base-package-builder': BUILDER, 'haiccing/base-middle': BASE }
const read = name => PJS[name] ?? null

// A package's folder: its package.json and its files ({ path: text }).
function pkg (name, pj, files) {
  const dir = join(root, name)
  put(dir, 'package.json', pj)
  for (const [p, v] of Object.entries(files)) put(dir, p, v)
  return dir
}
const B = s => Buffer.from(s)

test('owners: each named folder\'s owner down a base chain, a folder declared lower hiding the one above; one with none refused', (t) => {
  const chain = chainOf(PKG, read)
  t.alike(chain, [
    { name: 'base-own', owns: ['handlers/mapping', 'protocols/cpi', 'test/package-builder/atomic/pre-release', 'test-reports/full'] },
    { name: 'base-middle', owns: ['protocols'] },
    { name: 'base-package-builder', owns: ['handlers', 'protocols', 'test', 'test-reports'] }
  ], 'the chain from the package down, each its owns without its trailing /')
  const dir = pkg('owning', PKG, {
    'README.md': '# owning\n',
    'handlers/README.md': '# handlers/\n',
    'handlers/mapping/mapping.json': '{}',
    'protocols/bundle/README.md': '# bundle\n',
    'protocols/cpi/task/README.md': '# cpi/task\n',
    'test/package-builder/atomic/documentation/info/run.js': '',
    'test/package-builder/atomic/pre-release/own/run.js': '',
    'test-reports/full/full.json': '{}',
    'modules/pear-full-square/m/index.js': '',
    'modules/node_modules/x/index.js': '',
    'node_modules/y/index.js': '',
    'stray/deeper/file.md': ''
  })
  const { owners, refused } = ownersOf(dir, chain)
  t.alike(owners, {
    handlers: 'base-package-builder',
    'handlers/mapping': 'base-own',
    protocols: 'base-middle',
    'protocols/bundle': 'base-middle',
    'protocols/cpi': 'base-own',
    'protocols/cpi/task': 'base-own',
    test: 'base-package-builder',
    'test/package-builder': 'base-package-builder',
    'test/package-builder/atomic': 'base-package-builder',
    'test/package-builder/atomic/documentation': 'base-package-builder',
    'test/package-builder/atomic/documentation/info': 'base-package-builder',
    'test/package-builder/atomic/pre-release': 'base-own',
    'test/package-builder/atomic/pre-release/own': 'base-own',
    'test-reports': 'base-package-builder',
    'test-reports/full': 'base-own'
  }, 'each named folder its owner: downward, a folder declared lower hiding the one above (the base\'s protocols/ the builder\'s)')
  t.alike(refused, ['stray', 'stray/deeper'], 'a folder with none: refused; modules/ and node_modules apart')
  t.is(ownerOf('', chain), 'base-own', 'the root: the package\'s own')
  t.is(ownerOf('modules/pear-full-square/m', chain), null, 'modules/: apart, no owner')
})

test('base folders: a base\'s folders less those the package declares owned, the owned subfolders kept, `modules/` apart', (t) => {
  t.ok(inBase('handlers/README.md', PKG.owns) && inBase('test/package-builder/atomic/documentation/info/run.js', PKG.owns) && inBase('protocols/bundle/README.md', PKG.owns), 'a file in a base folder')
  t.absent(inBase('README.md', PKG.owns) || inBase('handlers/mapping/mapping.json', PKG.owns) || inBase('test/package-builder/atomic/pre-release/own/run.js', PKG.owns) || inBase('modules/pear-full-square/m/index.js', PKG.owns), 'a root file, a file in a folder the package owns, a module\'s: not')
  const ours = {
    'README.md': B('# ours\n'),
    'handlers/README.md': B('# handlers, changed\n'),
    'handlers/mapping/mapping.json': B('{"ours":1}'),
    'test/README.md': B('# test/\n'),
    'test/package-builder/atomic/documentation/info/run.js': B('// info\n'),
    'test/package-builder/atomic/documentation/new/run.js': B('// new\n'),
    'test/package-builder/atomic/pre-release/own/run.js': B('// own\n'),
    'modules/pear-full-square/m/index.js': B('// m, changed\n')
  }
  const theirs = {
    'README.md': B('# theirs\n'),
    'handlers/README.md': B('# handlers\n'),
    'handlers/mapping/mapping.json': B('{"theirs":1}'),
    'test/README.md': B('# test/\n'),
    'test/package-builder/atomic/documentation/info/run.js': B('// info\n'),
    'test/package-builder/atomic/documentation/gone.md': B('gone\n'),
    'test/package-builder/atomic/documentation/kept/run.js': B('// a folder ours does not carry\n'),
    'test/package-builder/atomic/pre-release/theirs/run.js': B('// theirs\n'),
    'howto/README.md': B('# howto/\n'),
    'modules/pear-full-square/m/index.js': B('// m\n')
  }
  t.alike(changes(ours, theirs, PKG.owns), { added: ['test/package-builder/atomic/documentation/new/run.js'], removed: ['test/package-builder/atomic/documentation/gone.md'], changed: ['handlers/README.md'] }, 'added, removed, changed: a folder the one does not carry left alone, not compared; the owned, the root and modules/ apart')
  t.alike(hidden(ours, theirs, PKG.owns), ['handlers/mapping', 'test/package-builder/atomic/pre-release'], 'the owned folders the other has, where the two differ')
  t.alike(hidden(theirs, theirs, PKG.owns), [], 'the same: none')
  const dir = join(root, 'written')
  for (const [p, v] of Object.entries(theirs)) put(dir, p, v.toString())
  writeChanges(dir, ours, changes(ours, theirs, PKG.owns))
  const after = filesOf(dir)
  t.alike(changes(ours, after, PKG.owns), { added: [], removed: [], changed: [] }, 'written: nothing left to change')
  t.is(after['test/package-builder/atomic/documentation/kept/run.js'].toString(), '// a folder ours does not carry\n', 'a folder not carried: as it was')
  t.is(after['handlers/mapping/mapping.json'].toString(), '{"theirs":1}', 'an owned subfolder: kept')
  t.is(after['README.md'].toString(), '# theirs\n', 'the root: kept')
  t.absent(existsSync(join(dir, 'test/package-builder/atomic/documentation/gone.md')), 'removed: deleted')
})

test('the builder: its top folders declared, no base', (t) => {
  t.alike(chainOf(BUILDER, read), [{ name: 'base-package-builder', owns: ['handlers', 'protocols', 'test', 'test-reports'] }], 'its chain: itself')
  const dir = pkg('base-package-builder', BUILDER, { 'handlers/README.md': '', 'protocols/bundle/README.md': '', 'test/package-builder/atomic/documentation/info/run.js': '', 'test-reports/README.md': '' })
  mkdirSync(join(dir, '.git'), { recursive: true })
  t.alike(ownersOf(dir, chainOf(BUILDER, read)).refused, [], 'every named folder its own; .git aside')
  t.absent(holdsBase(BUILDER, dir), 'no base: holds none')
  const middle = pkg('base-middle', BASE, {})
  t.ok(holdsBase(BASE, dir), 'a folder holding the base it names')
  t.absent(holdsBase(PKG, dir) || holdsBase(BASE, middle), 'a folder holding another')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
