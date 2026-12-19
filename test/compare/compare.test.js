// external/compare, bundle/compare: two bundles written here (bare-bundle),
// in a scratch folder, compared through the handler with a stand-in exec
// (stand-in.js). Removed after.
import test, { hook } from 'brittle'
import { writeFileSync, mkdtempSync, rmSync } from 'bare-fs'
import { join } from 'bare-path'
import os from 'bare-os'
import Bundle from 'bare-bundle'
import { compare } from '../../index.js'
import { standInExec } from '../stand-in.js'

const dir = mkdtempSync(join(os.tmpdir(), 'compare-'))
const addon = hash => ({ '.': { addon: { x64: `/../../addons/${hash}` } } })
// A bundle file: its files ({ path: text }) and resolutions.
function bundle (name, files, resolutions = {}) {
  const b = new Bundle()
  for (const [k, v] of Object.entries(files)) b.write(k, Buffer.from(v))
  b.resolutions = resolutions
  writeFileSync(join(dir, name), b.toBuffer())
  return join(dir, name)
}
const form = args => ({ protocol: 'bundle', action: 'compare', uri: ['.'], args, flags: {} })

const first = bundle('first.bundle', { '/main.js': 'main', '/a.js': 'a', '/b.js': 'b', '/test-reports/full/full.json': '{}' }, { '/a.js': addon('one') })

test('the same bundles: Same, its test reports aside', async (t) => {
  const second = bundle('same.bundle', { '/main.js': 'main', '/a.js': 'a', '/b.js': 'b', '/test-reports/full/full.json': '{"ok":true}', '/test-reports/full/full.md': '# report' }, { '/a.js': addon('one') })
  const said = await compare(standInExec(), form([first, second]))
  t.is(said, `Same: ${second} holds what ${first} holds, its test reports aside.`, 'the same: said in a line')
})

test('what the second adds, removes, changes; the resolutions and the addons; logged through exec', async (t) => {
  const second = bundle('second.bundle', { '/main.js': 'main', '/a.js': 'a changed', '/c.js': 'c' }, { '/a.js': addon('two') })
  const exec = standInExec()
  const said = await compare(exec, form([first, second]))
  t.alike(said.split('\n'), [
    `Differs: ${second} against ${first}, its test reports aside.`,
    'Added: /c.js',
    'Removed: /b.js',
    'Changed: /a.js',
    'The resolutions differ.',
    'The addons differ.'
  ], 'the outcome first, a fact a line')
  t.alike(exec.entries.map(e => [e.level, e.event]), [['verbose', 'read'], ['verbose', 'compare'], ['info', 'differs']], 'its steps at verbose, its outcome at info')
  t.is(exec.entries[2].line, `Differs: ${second} against ${first}, its test reports aside.`, 'the outcome\'s line, the answer\'s first')
  t.is(exec.entries[1].line, '1 added, 1 removed, 1 changed.', 'the step\'s line, from its result')
  const resolutions = bundle('resolutions.bundle', { '/main.js': 'main', '/a.js': 'a', '/b.js': 'b' }, { '/a.js': addon('one'), '/b.js': { x: '/a.js' } })
  t.alike((await compare(standInExec(), form([first, resolutions]))).split('\n').slice(1), ['The resolutions differ.', 'The addons are the same.'], 'only the resolutions')
})

test('a bundle not given: the usage thrown; a file not there: thrown', async (t) => {
  await t.exception(() => compare(standInExec(), form([first])), /usage: compare <bundle> <bundle>/, 'the usage')
  await t.exception(() => compare(standInExec(), form([first, join(dir, 'none.bundle')])), /no such file|ENOENT/i, 'a file not there')
})

hook('removed', () => rmSync(dir, { recursive: true, force: true }))
