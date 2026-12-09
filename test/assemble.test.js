// package-assemble.js's copy of a module of ours, on a stand-in package in a
// stand-in root (stand-in.js): the module its repository as is, its
// package.json's state, LICENSE, a page and a dotfile included; its git
// store, an installed node_modules/, a run's record/ and log left out.
// Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync, existsSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import os from 'bare-os'
import { walk } from 'base-engineering-platform'
import { standIn, put } from './stand-in.js'

const mod = join(dirname(fileURLToPath(import.meta.url)), '..')
const { root } = standIn('assemble-')
const m = join(root, 'pear-full-square', 'm')
const pkg = join(root, 'stand-in')
put(root, 'package.json', { workspaces: ['pear-full-square/m'] })
put(m, 'package.json', { name: 'm', type: 'module', main: 'index.js', status: 'active', pending: ['an issue'] })
put(m, 'index.js', 'export default 1\n')
put(m, 'README.md', '# m\n')
put(m, 'LICENSE', 'MIT\n')
put(m, '.hidden', 'a dotfile\n')
put(m, '.git/HEAD', 'ref: refs/heads/main\n')
put(m, 'node_modules/x/index.js', '')
put(m, 'record/r.json', '{}\n')
put(m, 'log', 'a run\n')
put(pkg, 'package.json', { type: 'module', modules: ['pear-full-square/m'] })
put(pkg, 'run.js', "console.log('run.js ran')\n")
const r = spawnSync(os.execPath(), [join(mod, 'package-assemble.js'), pkg, `--root=${root}`], { cwd: mod, stdio: ['ignore', 'pipe', 'pipe'] })
const copied = join(pkg, 'modules', 'pear-full-square', 'm')
const files = d => walk(d).map(f => f.path)

test('a module copied as is: its state, LICENSE, a page and a dotfile; not its git store, node_modules, record, log', (t) => {
  t.is(r.status, 0, 'package-assemble.js: exit 0')
  t.alike(files(copied), ['.hidden', 'LICENSE', 'README.md', 'index.js', 'package.json'], 'the files: the repository\'s, those four left out')
  for (const f of files(copied)) t.ok(readFileSync(join(copied, f)).equals(readFileSync(join(m, f))), `${f}: byte for byte`)
  t.alike((({ status, pending }) => ({ status, pending }))(JSON.parse(readFileSync(join(copied, 'package.json'), 'utf8'))), { status: 'active', pending: ['an issue'] }, 'its state kept')
  t.absent(existsSync(join(copied, '.git')), 'no .git')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
