// package-bundle.js's licence files, on a stand-in package in a stand-in
// root (stand-in.js): its modules assembled by package-assemble.js from that
// root (an omitted module's stub among them, its package.json's assemble
// options), then fixture third-party modules put into its
// modules/node_modules: two reached by its run.js (one scoped, one with a
// nested module of its own), one not, each with licence files and files
// that are not; bundled into a sources folder of its own, the running
// platform its host, and read back. Removed after.
import test, { hook } from 'brittle'
import { readFileSync, readdirSync, lstatSync, existsSync, rmSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import os from 'bare-os'
import Bundle from 'bare-bundle'
import { bundlePackage } from '../../index.js'
import { isLicence, thirdPartyOf } from '../../package-bundle.js'
import { standIn, put, platform, withDispatcher } from '../stand-in.js'

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const { root } = standIn('licences-')
const pkg = join(root, 'stand-in')
const nm = join(pkg, 'modules', 'node_modules')

put(pkg, 'package.json', { type: 'module', modules: [], assemble: { omit: ['omitted-c'] } })
withDispatcher(pkg)
put(pkg, 'run.js', [
  "import a from './modules/node_modules/reached-a/index.js'",
  "import c from './modules/node_modules/omitted-c/index.js'",
  "console.log('run.js ran', a, typeof c)",
  ''
].join('\n'))
const assembled = spawnSync(os.execPath(), [join(mod, 'package-assemble.js'), pkg, `--root=${root}`], { cwd: mod, stdio: ['ignore', 'pipe', 'pipe'] })

// The fixture modules, after the assembly (which replaces modules/).
const fixture = (at, index, files) => {
  put(nm, `${at}/package.json`, { name: at.split('/node_modules/').at(-1), type: 'module', main: 'index.js' })
  put(nm, `${at}/index.js`, index)
  for (const [f, v] of Object.entries(files)) put(nm, `${at}/${f}`, v)
}
fixture('reached-a', "import b from '@scope/reached-b'\nimport n from 'nested'\nexport default b + n\n", {
  'LICENSE-MIT': 'reached-a: MIT\n',
  'NOTICE.md': 'reached-a: a notice\n',
  'licence.txt': 'reached-a: a licence\n',
  'README.md': '# reached-a\n',
  'unused.js': 'export default 0\n',
  'docs/LICENSE': 'not at its top\n'
})
fixture('reached-a/node_modules/nested', 'export default 1\n', { LICENCE: 'nested: its own\n' })
fixture('@scope/reached-b', 'export default 2\n', { LICENSE: 'reached-b: MIT\n' })
fixture('unreached', 'export default 3\n', { LICENSE: 'unreached: MIT\n' })
// the stub the assembly wrote, a licence file put beside it
put(nm, 'omitted-c/LICENSE', 'omitted-c: never carried\n')

const entry = await bundlePackage({ folder: pkg, out: join(root, 'sources'), root, hosts: [platform] })
const b = Bundle.from(readFileSync(join(root, 'sources', entry.file)))
const has = k => b.exists(`/modules/node_modules/${k}`)

test('isLicence: a name beginning licence, license or notice, any case, anything after', (t) => {
  for (const n of ['LICENSE', 'LICENSE-MIT', 'License.md', 'licence.txt', 'LICENCE', 'NOTICE', 'notice.md']) t.ok(isLicence(n), n)
  for (const n of ['README.md', 'package.json', 'MY-LICENSE', 'COPYING']) t.absent(isLicence(n), `${n}: not one`)
})

test('thirdPartyOf: a bundle\'s file, its third-party module; a nested node_modules/ its own', (t) => {
  t.is(thirdPartyOf('/modules/node_modules/a/index.js'), 'a', 'a name')
  t.is(thirdPartyOf('/modules/node_modules/@s/b/lib/x.js'), '@s/b', 'a scoped name')
  t.is(thirdPartyOf('/modules/node_modules/a/node_modules/n/index.js'), 'a/node_modules/n', 'nested: its own module')
  t.is(thirdPartyOf('/modules/node_modules/a/node_modules/@s/b/index.js'), 'a/node_modules/@s/b', 'nested and scoped')
  t.is(thirdPartyOf('/modules/pear-full-square/m/index.js'), null, 'a module: none')
  t.is(thirdPartyOf('/run.js'), null, 'the package\'s own: none')
})

test('the licence files of what was reached, from the assembled copy; none of what was not', (t) => {
  t.is(assembled.status, 0, 'package-assemble.js: exit 0')
  t.ok(existsSync(join(nm, 'omitted-c', 'index.js')), 'the omitted module: its stub')
  for (const k of ['reached-a/LICENSE-MIT', 'reached-a/NOTICE.md', 'reached-a/licence.txt', 'reached-a/node_modules/nested/LICENCE', '@scope/reached-b/LICENSE']) {
    t.ok(has(k), `${k}: in the bundle`)
    t.ok(has(k) && b.read(`/modules/node_modules/${k}`).equals(readFileSync(join(nm, k))), `${k}: byte for byte`)
  }
  t.ok(has('reached-a/index.js') && has('omitted-c/index.js'), 'the code reached, the stub\'s among it')
  for (const k of ['reached-a/README.md', 'reached-a/unused.js', 'reached-a/docs/LICENSE']) t.absent(has(k), `${k}: not a licence file at its top, not reached: not in the bundle`)
  t.absent(has('unreached/LICENSE'), 'a module not reached: its licence not in the bundle')
  t.absent(has('omitted-c/LICENSE'), 'an omitted module\'s stub: left out')
})

test('every reached module\'s licence files, the dispatcher\'s own third-party code too', (t) => {
  const reached = new Set(Object.keys(b.files).map(thirdPartyOf).filter(m => m && m !== 'omitted-c'))
  t.ok(reached.has('bare-os'), 'the dispatcher\'s imports among them')
  const missing = []
  for (const m of reached) {
    for (const n of readdirSync(join(nm, m))) if (isLicence(n) && lstatSync(join(nm, m, n)).isFile() && !has(`${m}/${n}`)) missing.push(`${m}/${n}`)
  }
  t.alike(missing, [], 'none missing')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
