// The stand-in root the tests share (not a test file): a folder made for a
// test (mkdtemp), its package.json with workspaces (none of ours), its
// node_modules a link to the one the tests resolve from (the root's, or a
// package's modules/node_modules); and the running platform, the host its
// bundles are made for. Removed by the test after.
import { mkdirSync, writeFileSync, mkdtempSync, existsSync, symlinkSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import os from 'bare-os'
import { spawnSync } from 'bare-subprocess'

export const put = (root, f, v) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), typeof v === 'string' ? v : JSON.stringify(v, null, 2) + '\n') }
export const git = (dir, ...args) => spawnSync('git', ['-C', dir, '-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'init.defaultBranch=main', ...args], { stdio: ['ignore', 'pipe', 'pipe'] }).stdout.toString().trim()

// The platform running, as Bare names it.
export const platform = `${os.platform()}-${os.arch()}`

// The node_modules the tests resolve from: the nearest above this folder.
export function nodeModules () {
  let dir = dirname(fileURLToPath(import.meta.url))
  for (;;) {
    if (existsSync(join(dir, 'node_modules', 'brittle'))) return join(dir, 'node_modules')
    const up = dirname(dir)
    if (up === dir) throw new Error('no node_modules with brittle above the tests')
    dir = up
  }
}

// A stand-in root: { root }, its package.json and its node_modules.
export function standIn (name = 'builder-test-') {
  const root = mkdtempSync(join(os.tmpdir(), name))
  put(root, 'package.json', { workspaces: [] })
  symlinkSync(nodeModules(), join(root, 'node_modules'))
  return { root }
}
