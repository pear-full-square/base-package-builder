// The stand-in root the tests share (not a test file): a folder made for a
// test (mkdtemp), its package.json with workspaces (no modules) and its
// assemble.platforms, the running platform; its node_modules a link to the
// one the tests resolve from (the root's, or a package's
// modules/node_modules); and the running platform, the host its bundles are
// made for. Removed by the test after. And a stand-in exec, a
// handler's execution context: its log and step only; a stand-in
// bundle, a file of the files given; and the dispatcher a stand-in package
// takes, as its base update gives it: the carrying package's dispatcher/;
// and the test protocol it takes, the carrying package's protocols/test/,
// the test module among the root's workspaces.
import { mkdirSync, writeFileSync, readFileSync, mkdtempSync, existsSync, symlinkSync, realpathSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import os from 'bare-os'
import { spawnSync } from 'bare-subprocess'
import Bundle from 'bare-bundle'
import { copy } from '../lib/copy.js'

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

// The dispatcher's folder: the carrying package's dispatcher/, the nearest
// above this folder with a main.js.
export function dispatcherFolder () {
  let dir = dirname(fileURLToPath(import.meta.url))
  for (;;) {
    if (existsSync(join(dir, 'dispatcher', 'main.js'))) return join(dir, 'dispatcher')
    const up = dirname(dir)
    if (up === dir) throw new Error('no dispatcher/main.js above the tests')
    dir = up
  }
}
// A stand-in package's dispatcher/, as its base update gives it. -> the package.
export function withDispatcher (pkg) {
  copy(dispatcherFolder(), join(pkg, 'dispatcher'))
  return pkg
}

// The test protocol a stand-in package takes: the carrying package's
// protocols/test/, as its base update gives it, and the test module it then
// carries, base-package-builder-test, a workspace of the root, its copy
// the one the tests resolve from, its own tests left out (they import this
// module, which a stand-in does not carry). -> the package.
export const TEST_MODULE = 'pear-full-square/base-package-builder-test'
export function withTestProtocol (root, pkg) {
  copy(join(dirname(dispatcherFolder()), 'protocols', 'test'), join(pkg, 'protocols', 'test'))
  if (!existsSync(join(root, TEST_MODULE))) {
    copy(realpathSync(join(nodeModules(), 'base-package-builder-test')), join(root, TEST_MODULE), { skip: r => r === 'test' })
    const top = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    put(root, 'package.json', { ...top, workspaces: [...(top.workspaces ?? []), TEST_MODULE] })
  }
  return pkg
}

// A stand-in root: { root }, its package.json and its node_modules.
export function standIn (name = 'builder-test-') {
  const root = mkdtempSync(join(os.tmpdir(), name))
  put(root, 'package.json', { workspaces: [], assemble: { platforms: [platform] } })
  symlinkSync(nodeModules(), join(root, 'node_modules'))
  return { root }
}

// A stand-in exec, as the execution builds one (log, step): its entries
// kept in order, { level, event, line }; a step's line said once its result
// is there (a function of it), a step that throws logged, then thrown on.
export function standInExec () {
  const entries = []
  const log = (level, event, line) => { entries.push({ level, event, line }) }
  const step = async (event, line, fn, level = 'verbose') => {
    let r
    try { r = await fn() } catch (err) {
      log(level, event, `${typeof line === 'function' ? event : line}: failed, ${err.message}`)
      throw err
    }
    log(level, event, typeof line === 'function' ? line(r) : line)
    return r
  }
  return { entries, log, step }
}

// A stand-in bundle written to a file: its files, { <path>: text }, each
// path from the package's top. -> the file.
export function bundleOf (file, files) {
  const b = new Bundle()
  for (const [p, v] of Object.entries(files)) b.write(`/${p}`, Buffer.from(typeof v === 'string' ? v : JSON.stringify(v, null, 2) + '\n'))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, b.toBuffer())
  return file
}
