// external/diff, package/diff: a package's folder against its release
// bundle, no build: a package and a sources folder written here
// (stand-in.js's put and bundleOf; the release's haiccing/manifest.json,
// its entry's file), the package against it through the handler with a
// stand-in exec (stand-in.js). Removed after.
import test, { hook } from 'brittle'
import { writeFileSync, mkdtempSync, rmSync } from 'bare-fs'
import { join } from 'bare-path'
import os from 'bare-os'
import { diff } from '../../index.js'
import { standInExec, put, bundleOf } from '../stand-in.js'

const dir = mkdtempSync(join(os.tmpdir(), 'diff-'))
const pkg = join(dir, 'haiccing', 'stand-in')
const release = join(dir, 'release')
const other = join(dir, 'other')
// The release: its manifest naming its bundle, the package's own files and
// what a bundle adds: a third-party module reached and its licence, and
// its test report.
const released = {
  'package.json': '{}\n',
  'main.js': 'main\n',
  'a.js': 'a\n',
  'b.js': 'b\n',
  'modules/node_modules/x/index.js': 'x\n',
  'modules/node_modules/x/LICENSE': 'MIT\n',
  'test-reports/full/full.json': '{"ok":true}\n'
}
bundleOf(join(release, 'haiccing', 'stand-in.bundle'), released)
put(release, 'haiccing/manifest.json', { packages: { 'haiccing/stand-in': { file: 'haiccing/stand-in.bundle' } } })
put(other, 'haiccing/manifest.json', { packages: {} })
// The package as released: its own files, its third-party code (all of
// it, not only what is reached), a *.bare and another test report.
const asReleased = () => {
  rmSync(pkg, { recursive: true, force: true })
  for (const [p, v] of Object.entries(released)) if (!p.startsWith('modules/node_modules/') && !p.startsWith('test-reports/')) put(pkg, p, v)
  put(pkg, 'modules/node_modules/x/index.js', 'x\n')
  put(pkg, 'modules/node_modules/y/index.js', 'not reached\n')
  put(pkg, 'stand-in.bare', 'a built file\n')
  put(pkg, 'test-reports/full/full.json', '{"ok":false}\n')
}
const form = (args, flags = { release }) => ({ protocol: 'package', action: 'diff', uri: ['.'], args, flags })
const run = (flags, exec = standInExec()) => diff(exec, form([pkg], flags))

test('the same: the package is its release, what a bundle adds and the test reports aside', async (t) => {
  asReleased()
  const exec = standInExec()
  t.is(await run({ release }, exec), 'Same: haiccing/stand-in is its release, file by file, its test reports aside.', 'the same, said')
  t.alike(exec.entries.map(e => [e.level, e.event]), [['verbose', 'read'], ['verbose', 'entry'], ['verbose', 'compare'], ['info', 'same']], 'its steps, its outcome at info')
})

test('differs: each file added, removed, changed, a fact a line', async (t) => {
  asReleased()
  writeFileSync(join(pkg, 'a.js'), 'a changed\n')
  rmSync(join(pkg, 'b.js'))
  put(pkg, 'c.js', 'c\n')
  t.alike((await run({ release })).split('\n'), [
    'Differs: haiccing/stand-in against its release, file by file, its test reports aside.',
    'Added: /c.js',
    'Removed: /b.js',
    'Changed: /a.js'
  ], 'the outcome first, a fact a line')
})

test('not released: no entry in its organisation\'s manifest, or no manifest', async (t) => {
  asReleased()
  t.is(await run({ release: other }), `Not released: haiccing/stand-in is not in ${other}.`, 'not in the manifest')
  t.is(await run({ release: join(dir, 'none') }), `Not released: haiccing/stand-in is not in ${join(dir, 'none')}.`, 'no manifest')
})

test('the boundary: not a package, refused; the package or the release not given, the usage thrown', async (t) => {
  await t.exception(() => diff(standInExec(), form([join(dir, 'none')])), /^Error: Refused: .*none, not a package\.$/, 'not a package')
  for (const [args, flags, what] of [[[], { release }, 'no package'], [[pkg], {}, 'no release'], [[pkg], { release: true }, 'release without a folder']]) {
    await t.exception(() => diff(standInExec(), form(args, flags)), /usage: diff <package folder> --release=<folder>/, what)
  }
})

hook('removed', () => rmSync(dir, { recursive: true, force: true }))
