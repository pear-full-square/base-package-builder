// module-push: bundle/module-push, a push request of a package's changed
// modules, from its bundle (README.md beside it): each platform module the
// bundle carries (modules/<org>/<module>/, the third-party code apart)
// against its repository's copy in the modules folder as it is, what is
// not the repository's left out (lib/layers.js's skipModule; links and
// *.bare, as the bundle leaves them); a changed one written over it, a file
// it no longer holds deleted. Nothing committed: whether a repository moved
// on since the package took it is the caller's check. A dry run: what it
// would write, said, nothing written.
import { readFileSync, existsSync, statSync } from 'bare-fs'
import { join } from 'bare-path'
import Bundle from 'bare-bundle'
import { walk } from '../../lib/walk.js'
import { skipModule } from '../../lib/layers.js'
import { writeChanges } from '../../lib/generic.js'
import { answered } from '../compare/index.js'

const USAGE = 'usage: module-push <bundle> --modules=<folder>'

// The platform modules a bundle carries: { <org>/<module>: { <path>: bytes } }.
function modulesOf (b) {
  const out = {}
  for (const k of Object.keys(b.files)) {
    const m = /^\/modules\/([^/]+)\/([^/]+)\/(.+)$/.exec(k)
    if (!m || m[1] === 'node_modules') continue
    const mod = `${m[1]}/${m[2]}`
    out[mod] ??= {}
    out[mod][m[3]] = b.read(k)
  }
  return out
}

// The boundary, checked once: the bundle a bundle, the modules folder
// holding a copy of each platform module it carries. -> its modules.
function boundary (file, folder) {
  if (typeof file !== 'string' || typeof folder !== 'string') throw new Error(USAGE)
  let b = null
  // catch: not a file, or not a bundle: refused below
  try { b = Bundle.from(readFileSync(file)) } catch { b = null }
  if (!b) throw new Error(`Refused: ${file}, not a bundle.`)
  const modules = modulesOf(b)
  const missing = Object.keys(modules).filter(m => !existsSync(join(folder, m)) || !statSync(join(folder, m)).isDirectory()).sort()
  if (missing.length) throw new Error(`Refused: ${folder}, no copy of ${missing.join(', ')}.`)
  return modules
}

// A module's copy against the bundle's: what it adds, changes and removes.
function changesOf (files, copy) {
  const there = walk(copy, { skip: skipModule }).filter(f => f.link === undefined && !f.path.endsWith('.bare')).map(f => f.path)
  const has = new Set(there)
  const paths = Object.keys(files).sort()
  return {
    added: paths.filter(p => !has.has(p)),
    changed: paths.filter(p => has.has(p) && !readFileSync(join(copy, p)).equals(files[p])),
    removed: there.filter(p => !(p in files)).sort()
  }
}

export async function modulePush (exec, { args, flags }) {
  const [file] = args
  const { modules: folder } = flags
  const dry = flags['dry-run'] === true
  const modules = await exec.step('read', m => `Read ${file}: ${Object.keys(m).length} platform modules.`, () => boundary(file, folder))
  const names = Object.keys(modules).sort()
  const found = await exec.step('compare', f => `${f.filter(x => x.n).length} of ${names.length} changed.`, () => names.map(m => {
    const d = changesOf(modules[m], join(folder, m))
    return { module: m, d, n: d.added.length + d.changed.length + d.removed.length }
  }))
  const changed = found.filter(x => x.n)
  const lines = found.map(({ module, d, n }) => n ? `${dry ? 'To write' : 'Written'}: ${module}, ${d.added.length} added, ${d.changed.length} changed, ${d.removed.length} removed.` : `Same: ${module}.`)
  if (!changed.length) return answered(exec, 'same', [`Same: the ${names.length} platform modules ${file} carries are their copies in ${folder}.`, ...lines].join('\n'))
  if (dry) return answered(exec, 'dryRun', [`Dry run: ${changed.length} of ${names.length} platform modules to write into their copies in ${folder}, nothing written.`, ...lines].join('\n'))
  await exec.step('write', `Wrote ${changed.length} modules.`, () => { for (const { module, d } of changed) writeChanges(join(folder, module), modules[module], d) })
  return answered(exec, 'written', [`Written: ${changed.length} of ${names.length} platform modules into their copies in ${folder}, nothing committed.`, ...lines].join('\n'))
}
