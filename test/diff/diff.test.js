// external/diff, bundle/diff: a build and a release, two sources folders
// written here (bare-bundle; each its haiccing/manifest.json, an entry's
// content package-bundle.js's contentOf), a package's build against its
// release through the handler with a stand-in exec (stand-in.js). Removed
// after.
import test, { hook } from 'brittle'
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'bare-fs'
import { join } from 'bare-path'
import os from 'bare-os'
import Bundle from 'bare-bundle'
import { diff, contentOf } from '../../index.js'
import { standInExec } from '../stand-in.js'

const dir = mkdtempSync(join(os.tmpdir(), 'diff-'))
const build = join(dir, 'build')
const release = join(dir, 'release')
const manifests = {}
// A package bundled into a sources folder: its files ({ path: text }), its
// addons, its manifest entry beside the others.
function put (folder, name, files, addons = []) {
  const b = new Bundle()
  for (const [k, v] of Object.entries(files)) b.write(k, Buffer.from(v))
  const file = `${name}.bundle`
  mkdirSync(join(folder, 'haiccing'), { recursive: true })
  writeFileSync(join(folder, file), b.toBuffer())
  const mf = join(folder, 'haiccing', 'manifest.json')
  const manifest = { packages: { ...(manifests[mf] ?? {}), [name]: { file, content: contentOf(b, addons), addons } } }
  manifests[mf] = manifest.packages
  writeFileSync(mf, JSON.stringify(manifest, null, 2) + '\n')
}
const form = (args, flags = { build, release }) => ({ protocol: 'bundle', action: 'diff', uri: ['.'], args, flags })
const run = (name, exec = standInExec()) => diff(exec, form([name]))

put(release, 'haiccing/same', { '/main.js': 'main', '/test-reports/full/full.json': '{}' })
put(build, 'haiccing/same', { '/main.js': 'main', '/test-reports/full/full.json': '{"ok":true}' })
put(build, 'haiccing/new', { '/main.js': 'main' })
put(release, 'haiccing/released-only', { '/main.js': 'main' })
put(release, 'haiccing/changed', { '/main.js': 'main', '/a.js': 'a', '/b.js': 'b' }, ['one'])
put(build, 'haiccing/changed', { '/main.js': 'main', '/a.js': 'a changed', '/c.js': 'c' }, ['two'])

test('not built, new, the same: each said', async (t) => {
  t.is(await run('haiccing/released-only'), `Not built: haiccing/released-only is not in ${build}.`, 'not built')
  t.is(await run('haiccing/other'), `Not built: haiccing/other is not in ${build}.`, 'in neither')
  t.is(await run('haiccing/new'), `New: haiccing/new is built, not released in ${release}.`, 'new')
  const exec = standInExec()
  t.is(await run('haiccing/same', exec), 'Same: haiccing/same as built is its release, its test reports aside.', 'the same: its test reports aside')
  t.alike(exec.entries, [{ level: 'verbose', event: 'entries', line: 'Its build found, its release found.' }, { level: 'info', event: 'same', line: 'Same: haiccing/same as built is its release, its test reports aside.' }], 'its step, its outcome at info')
})

test('differs: the files, the resolutions, the addons the entries\'', async (t) => {
  const exec = standInExec()
  t.alike((await run('haiccing/changed', exec)).split('\n'), [
    'Differs: haiccing/changed as built against its release, its test reports aside.',
    'Added: /c.js',
    'Removed: /b.js',
    'Changed: /a.js',
    'The resolutions are the same.',
    'The addons differ.'
  ], 'the outcome first, a fact a line')
  t.alike(exec.entries.map(e => e.event), ['entries', 'compare', 'differs'], 'its steps, its outcome')
})

test('the package or a folder not given: the usage thrown', async (t) => {
  for (const [args, flags, what] of [[[], { build, release }, 'no package'], [['same'], { build, release }, 'not <org>/<package>'], [['haiccing/same'], { release }, 'no build'], [['haiccing/same'], { build, release: true }, 'release without a folder']]) {
    await t.exception(() => diff(standInExec(), form(args, flags)), /usage: diff <org>\/<package> --build=<folder> --release=<folder>/, what)
  }
})

hook('removed', () => rmSync(dir, { recursive: true, force: true }))
