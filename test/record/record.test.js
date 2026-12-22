// package-assemble.js's record, third-party.json, from a stand-in root of
// its own here: a module declaring a dependency at latest, one from GitHub
// with a commit, an alias, and one at a version; third-party code below
// them, an alias the root has that third-party code imports and no module
// declares; a lockfile with versions, integrity and URLs, not read. Each
// entry its name, its licence (the installed copy's) and where from;
// nothing else. Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import os from 'bare-os'
import { standIn, put, platform, withDispatcher } from '../stand-in.js'

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const readJson = f => JSON.parse(readFileSync(f, 'utf8'))

const { root } = standIn('record-')
rmSync(join(root, 'node_modules'))
put(root, 'package.json', { workspaces: ['an-org/m'], dependencies: { util: 'npm:real-util@1.0.0' }, assemble: { platforms: [platform] } })
put(root, 'package-lock.json', { packages: { 'node_modules/dep-a': { version: '9.9.9', resolved: 'https://registry.npmjs.org/dep-a/-/dep-a-9.9.9.tgz', integrity: 'sha512-x', license: 'From-The-Lock' } } })
put(root, 'an-org/m/package.json', { name: 'm', type: 'module', dependencies: { 'dep-a': 'latest', gh: 'github:an-org/gh#0123456789abcdef', al: 'npm:real-al@latest', old: '1.0.0' } })
put(root, 'an-org/m/index.js', 'export default 1\n')
put(root, 'node_modules/dep-a/package.json', { name: 'dep-a', version: '2.0.0', license: 'MIT', dependencies: { 'dep-b': '^1' } })
put(root, 'node_modules/dep-a/index.js', "module.exports = require('util')\n")
put(root, 'node_modules/dep-b/package.json', { name: 'dep-b', version: '1.2.0', license: 'ISC' })
put(root, 'node_modules/gh/package.json', { name: 'gh', version: '0.0.0-development', license: 'MIT' })
put(root, 'node_modules/al/package.json', { name: 'real-al', version: '3.0.0', license: 'Apache-2.0' })
put(root, 'node_modules/old/package.json', { name: 'old', version: '1.0.0' })
put(root, 'node_modules/util/package.json', { name: 'real-util', version: '1.0.0', license: 'Apache-2.0' })
const pkg = join(root, 'an-org', 'p')
put(pkg, 'package.json', { type: 'module', modules: ['an-org/m'] })
withDispatcher(pkg)
const r = spawnSync(os.execPath(), [join(mod, 'package-assemble.js'), pkg, `--root=${root}`], { cwd: mod, stdio: ['ignore', 'pipe', 'pipe'] })

test('third-party.json: each its name, licence and where from (npm, an alias\'s real package, github:<org>/<repo>); no version, commit or integrity, no lockfile read', (t) => {
  t.is(r.status, 0, 'package-assemble.js: exit 0')
  const record = readJson(join(pkg, 'modules', 'third-party.json'))
  t.alike(Object.keys(record), ['platforms', 'omitted', 'modules'], 'its keys')
  t.alike(record.modules, [
    { name: 'al', license: 'Apache-2.0', resolved: 'real-al' },
    { name: 'dep-a', license: 'MIT', resolved: 'npm' },
    { name: 'dep-b', license: 'ISC', resolved: 'npm' },
    { name: 'gh', license: 'MIT', resolved: 'github:an-org/gh' },
    { name: 'old', license: null, resolved: 'npm' },
    { name: 'util', license: 'Apache-2.0', resolved: 'real-util' }
  ], 'declared at latest, at a version, below: npm; an alias, declared or the root\'s only: its real package; GitHub: its repository, the commit not recorded; the licence the installed copy\'s, the lockfile\'s not read')
  t.ok(readFileSync(join(pkg, 'modules', 'README.md'), 'utf8').includes('each recorded in `third-party.json`'), 'its README: the record named')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
