// external/base-diff, bundle/base-diff: a package's bundle (stand-in.js's
// bundleOf) against a copy of its base's repository, both written in a
// stand-in root, through the handler with a stand-in exec. Removed after.
import test, { hook } from 'brittle'
import { rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { baseDiff } from '../../index.js'
import { standIn, put, bundleOf, standInExec } from '../stand-in.js'

const { root } = standIn('base-diff-')
const PJ = { name: 'base-own', base: 'haiccing/base-package-builder', owns: ['handlers/mapping/', 'test/package-builder/atomic/pre-release/'] }

// The base's copy: its package.json, its files, a .git aside.
const base = join(root, 'base-package-builder')
put(base, 'package.json', { name: 'base-package-builder', owns: ['handlers/', 'test/', 'howto/'] })
put(base, '.git/HEAD', 'ref: refs/heads/main\n')
const BASE = {
  'README.md': '# base-package-builder\n',
  'handlers/README.md': '# handlers/\n',
  'handlers/mapping/mapping.json': '{"builder":true}',
  'test/run.js': '// runner\n',
  'test/package-builder/atomic/documentation/info/run.js': '// info\n',
  'test/package-builder/atomic/pre-release/pre-release/run.js': '// its own\n',
  'howto/README.md': '# howto/\n'
}
for (const [p, v] of Object.entries(BASE)) put(base, p, v)

// The package's bundle: its package.json, the base's files, some changed.
const bundle = (name, files) => bundleOf(join(root, `${name}.bundle`), { 'package.json': PJ, ...files })
const SAME = { 'README.md': '# base-own\n', 'handlers/README.md': '# handlers/\n', 'handlers/mapping/mapping.json': '{"builder":true}', 'test/run.js': '// runner\n', 'test/package-builder/atomic/documentation/info/run.js': '// info\n', 'test/package-builder/atomic/pre-release/pre-release/run.js': '// its own\n', 'main.js': '// generated\n', 'modules/pear-full-square/m/index.js': '// m\n' }
const form = (args, flags) => ({ protocol: 'bundle', action: 'base-diff', uri: ['.'], args, flags })
const run = (file, flags = { base }, exec = standInExec()) => baseDiff(exec, form([file], flags))

test('the same: the base folders the release carries, a folder it does not carry not compared', async (t) => {
  const file = bundle('same', SAME)
  const exec = standInExec()
  t.is(await run(file, { base }, exec), `Same: the base folders ${file} carries are ${base}'s.`, 'howto/ not carried: not compared; the root and modules/ apart')
  t.alike(exec.entries.map(e => e.event), ['read', 'compare', 'same'], 'its steps, its outcome')
})

test('differs: a line a file added, removed or changed; the owned, the root and modules/ apart', async (t) => {
  const { 'test/run.js': gone, ...rest } = SAME
  const file = bundle('differs', { ...rest, 'handlers/README.md': '# handlers/, changed\n', 'test/package-builder/atomic/documentation/new/run.js': '// new\n', 'test/package-builder/atomic/pre-release/own/run.js': '// own\n' })
  t.alike((await run(file)).split('\n'), [
    `Differs: the base folders ${file} carries against ${base}.`,
    'Added: test/package-builder/atomic/documentation/new/run.js',
    'Removed: test/run.js',
    'Changed: handlers/README.md',
    'A merge may be in play: test/package-builder/atomic/pre-release/, the package\'s own hiding haiccing/base-package-builder\'s.'
  ], 'the outcome first, a fact a line')
})

test('a merge may be in play: each base folder the package\'s owned folder hides, where the two differ', async (t) => {
  const file = bundle('hiding', { ...SAME, 'handlers/mapping/mapping.json': '{"own":true}' })
  t.alike((await run(file)).split('\n'), [
    `Same: the base folders ${file} carries are ${base}'s.`,
    'A merge may be in play: handlers/mapping/, the package\'s own hiding haiccing/base-package-builder\'s.'
  ], 'the hidden folder that differs said; the one the same not')
})

test('the boundary: not a package\'s bundle, a base not the one named, or not given: refused, thrown', async (t) => {
  const file = bundle('bounded', SAME)
  put(root, 'not-a.bundle', 'text')
  const other = join(root, 'other')
  put(other, 'package.json', { name: 'base-other' })
  await t.exception(() => run(join(root, 'not-a.bundle')), /^Error: Refused: .*not-a\.bundle, not a package's bundle\.$/, 'not a bundle')
  await t.exception(() => run(join(root, 'none.bundle')), /not a package's bundle/, 'not there')
  await t.exception(() => run(bundleOf(join(root, 'bad-pj.bundle'), { 'package.json': '{ not json' })), /^Error: Refused: .*bad-pj\.bundle, not a package's bundle\.$/, 'a package.json that does not read')
  await t.exception(() => run(file, { base: other }), /Refused: .*other, not a folder holding haiccing\/base-package-builder\./, 'another repository')
  await t.exception(() => run(file, { base: join(root, 'nowhere') }), /not a folder holding/, 'no folder')
  await t.exception(() => run(bundleOf(join(root, 'no-base.bundle'), { 'package.json': { name: 'x' } })), /a base: the bundle names none/, 'a bundle naming no base')
  await t.exception(() => run(file, {}), /usage: base-diff <bundle> --base=<folder>/, 'no base given')
})

test('dry run: the same run, nothing written', async (t) => {
  const file = bundle('dry', { ...SAME, 'handlers/README.md': '# changed\n' })
  const said = await run(file, { base, 'dry-run': true })
  t.is(said.split('\n')[1], 'Changed: handlers/README.md', 'what differs, said')
  t.is(await run(file, { base }), said, 'as without the flag')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
