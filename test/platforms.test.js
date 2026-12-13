// The platforms read from the root a package is built from (its
// package.json's assemble.platforms, given by the task layer;
// base-engineering-platform's PLATFORMS where it has none), and the
// package's organisation its folder's. Assembled (package-assemble.js) from
// a stand-in root of its own here (a module, third-party code with
// prebuilds and Bare's runtimes for platforms named here and the
// module's), the root's platforms and then none; bundled
// (package-bundle.js) from a stand-in root (stand-in.js), a package
// reaching a native addon, its hosts the root's, the module's, or given:
// each native addon of its assembled copy given a stand-in prebuild for
// every platform it has none for, so it bundles the same where only the
// running platform's are there (the module's tests run from a package's
// bundle, its instance holding only those). Removed after.
import test, { hook } from 'brittle'
import { readFileSync, existsSync, statSync, rmSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import os from 'bare-os'
import { PLATFORMS } from 'base-engineering-platform'
import { bundlePackage } from '../index.js'
import { walk } from '../lib/walk.js'
import { standIn, put, platform } from './stand-in.js'

const mod = join(dirname(fileURLToPath(import.meta.url)), '..')
const run = (args, cwd = mod) => spawnSync(os.execPath(), args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] })
const readJson = f => JSON.parse(readFileSync(f, 'utf8'))

// The assembly's root: its node_modules its own.
const { root } = standIn('platforms-')
rmSync(join(root, 'node_modules'))
const named = ['os-a', 'os-b']
const runtimes = [...named, ...PLATFORMS].map(p => `bare-runtime-${p}`)
put(root, 'an-org/m/package.json', { name: 'm', type: 'module', dependencies: Object.fromEntries(['native-x', ...runtimes].map(d => [d, '1'])) })
put(root, 'an-org/m/index.js', 'export default 1\n')
put(root, 'node_modules/native-x/package.json', { name: 'native-x', version: '1.0.0' })
for (const p of [...named, ...PLATFORMS]) put(root, `node_modules/native-x/prebuilds/${p}/x.bare`, 'an addon\n')
for (const r of runtimes) {
  put(root, `node_modules/${r}/package.json`, { name: r, version: '1.0.0' })
  put(root, `node_modules/${r}/bin/bare`, 'a runtime\n')
}
const assembled = (name, assemble) => {
  put(root, 'package.json', { workspaces: ['an-org/m'], ...(assemble ? { assemble } : {}) })
  const pkg = join(root, 'an-org', name)
  put(pkg, 'package.json', { type: 'module', modules: ['an-org/m'], assemble: { platforms: ['os-b'] } })
  const r = run([join(mod, 'package-assemble.js'), pkg, `--root=${root}`])
  return { r, out: join(pkg, 'modules') }
}
const given = assembled('given', { platforms: ['os-a'] })
const none = assembled('none', {})
const exec = f => (statSync(f).mode & 0o111) !== 0

test('assembled for the root\'s platforms: the prebuilds kept, the runtimes made executable, third-party.json and the README naming them; the package\'s own not read', (t) => {
  t.is(given.r.status, 0, 'package-assemble.js: exit 0')
  const nm = join(given.out, 'node_modules')
  t.ok(existsSync(join(nm, 'native-x', 'prebuilds', 'os-a', 'x.bare')), 'os-a\'s prebuild kept')
  for (const p of ['os-b', ...PLATFORMS]) t.absent(existsSync(join(nm, 'native-x', 'prebuilds', p)), `${p}'s prebuild left out`)
  t.ok(exec(join(nm, 'bare-runtime-os-a', 'bin', 'bare')), 'os-a\'s runtime executable')
  for (const p of ['os-b', ...PLATFORMS]) t.absent(exec(join(nm, `bare-runtime-${p}`, 'bin', 'bare')), `${p}'s runtime as it was`)
  t.alike(readJson(join(given.out, 'third-party.json')).platforms, ['os-a'], 'third-party.json: the root\'s')
  t.ok(readFileSync(join(given.out, 'README.md'), 'utf8').includes('modules for os-a, each'), 'its README: the root\'s')
})

test('assembled where the root has none: base-engineering-platform\'s', (t) => {
  t.is(none.r.status, 0, 'package-assemble.js: exit 0')
  const nm = join(none.out, 'node_modules')
  for (const p of PLATFORMS) {
    t.ok(existsSync(join(nm, 'native-x', 'prebuilds', p, 'x.bare')), `${p}'s prebuild kept`)
    t.ok(exec(join(nm, `bare-runtime-${p}`, 'bin', 'bare')), `${p}'s runtime executable`)
  }
  for (const p of named) t.absent(existsSync(join(nm, 'native-x', 'prebuilds', p)), `${p}'s prebuild left out`)
  t.alike(readJson(join(none.out, 'third-party.json')).platforms, PLATFORMS, 'third-party.json: the module\'s')
  t.ok(readFileSync(join(none.out, 'README.md'), 'utf8').includes(`modules for ${PLATFORMS.join(', ')}, each`), 'its README: the module\'s')
})

// The bundle's root: the tests' node_modules (stand-in.js), the package
// reaching bare-os, a native addon; each addon's prebuilds, the running
// platform's and a stand-in for each other one, after the assembly.
const { root: top } = standIn('platforms-bundle-')
const pkg = join(top, 'an-org', 'stand-in')
put(pkg, 'package.json', { type: 'module', modules: [] })
put(pkg, 'run.js', "import os from './modules/node_modules/bare-os/index.js'\nconsole.log(os.platform())\n")
const assembledToo = run([join(mod, 'package-assemble.js'), pkg, `--root=${top}`])
const nm = join(pkg, 'modules', 'node_modules')
for (const { path } of walk(nm)) {
  const at = /^(.+)\/prebuilds\/([^/]+)\/([^/]+\.bare)$/.exec(path)
  if (!at || at[2] !== platform) continue
  for (const p of new Set([platform, ...PLATFORMS])) if (!existsSync(join(nm, at[1], 'prebuilds', p, at[3]))) put(nm, `${at[1]}/prebuilds/${p}/${at[3]}`, `a stand-in prebuild: ${p}, ${at[3]}\n`)
}
const bundled = async (platforms, hosts) => {
  put(top, 'package.json', { workspaces: [], ...(platforms ? { assemble: { platforms } } : {}) })
  return bundlePackage({ folder: pkg, out: join(top, 'sources'), root: top, ...(hosts ? { hosts } : {}) })
}

test('bundled for the root\'s platforms, the module\'s where it has none, the hosts given over both', async (t) => {
  t.is(assembledToo.status, 0, 'package-assemble.js: exit 0')
  const one = (await bundled([platform])).addons.length
  const all = (await bundled(PLATFORMS)).addons.length
  t.ok(one > 0, 'the root\'s one platform: its addons')
  t.ok(all > one, 'the root\'s every platform: more')
  t.is((await bundled(null)).addons.length, all, 'none in the root: the module\'s, every platform')
  t.is((await bundled(PLATFORMS, [platform])).addons.length, one, 'the hosts given: theirs, not the root\'s')
  put(top, 'package.json', { workspaces: [], assemble: { platforms: [platform] } })
  const r = run([join(mod, 'package-bundle.js'), pkg, `--out=${join(top, 'program')}`, `--root=${top}`])
  t.is(r.status, 0, 'the program: exit 0')
  t.is(JSON.parse(r.stdout.toString()).addons, one, 'the program: the root\'s')
})

test('the package\'s organisation its folder\'s, none given; given, the one given', async (t) => {
  const entry = await bundled([platform])
  t.is(entry.file, 'an-org/stand-in.bundle', 'its file: under its folder\'s organisation')
  t.ok(readJson(join(top, 'sources', 'an-org', 'manifest.json')).packages['an-org/stand-in'], 'its manifest entry: <org>/<package>')
  const r = run([join(mod, 'package-bundle.js'), pkg, `--out=${join(top, 'program')}`, `--root=${top}`])
  t.is(JSON.parse(r.stdout.toString()).file, 'an-org/stand-in.bundle', 'the program: its folder\'s')
  const o = run([join(mod, 'package-bundle.js'), pkg, `--out=${join(top, 'program')}`, '--org=another', `--root=${top}`])
  t.is(JSON.parse(o.stdout.toString()).file, 'another/stand-in.bundle', 'the program, --org given: that one')
})

hook('removed', () => {
  rmSync(root, { recursive: true, force: true })
  rmSync(top, { recursive: true, force: true })
})
