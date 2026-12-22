// module-update: package/module-update, a package's modules brought up to
// their repositories, from sources (README.md beside it): each platform
// module the package carries (modules/<org>/<module>/, the third-party code
// apart) against its repository in the modules folder as it is, what is
// not the repository's left out (lib/layers.js's skipModule): a file's
// bytes, its exec bit, a link's text. One that differs replaced whole, but
// its .git (lib/copy.js). A module whose test files differ, a file added or
// removed under its test/: stopped, thrown, nothing written, the package's
// tests needing a task of their own first. A dry run: what would change,
// said, nothing written.
import { readFileSync, readdirSync, rmSync, existsSync, statSync, lstatSync } from 'bare-fs'
import { join } from 'bare-path'
import { walk } from '../../lib/walk.js'
import { copy } from '../../lib/copy.js'
import { skipModule } from '../../lib/layers.js'
import { answered } from '../compare/index.js'

const USAGE = 'usage: module-update <package folder> --modules=<folder>'
const isDir = p => existsSync(p) && statSync(p).isDirectory()

// The platform modules a package carries, <org>/<module>, sorted.
function carried (folder) {
  const at = join(folder, 'modules')
  const dirs = p => isDir(p) ? readdirSync(p).filter(n => lstatSync(join(p, n)).isDirectory()).sort() : []
  return dirs(at).filter(o => o !== 'node_modules').flatMap(o => dirs(join(at, o)).map(m => `${o}/${m}`))
}

// The boundary, checked once: the package folder a package, the modules
// folder holding each module it carries. -> its modules.
function boundary (folder, modules) {
  if (typeof folder !== 'string' || typeof modules !== 'string') throw new Error(USAGE)
  if (!existsSync(join(folder, 'package.json'))) throw new Error(`Refused: ${folder}, not a package.`)
  const all = carried(folder)
  const missing = all.filter(m => !isDir(join(modules, m)))
  if (missing.length) throw new Error(`Refused: ${modules}, no repository of ${missing.join(', ')}.`)
  return all
}

// Two folders' files as is, what is not the repository's left out: the
// paths that differ (in one only, or a link's text, an exec bit or the
// bytes not the same), sorted.
function differing (a, b) {
  const files = d => new Map(walk(d, { skip: skipModule }).map(f => [f.path, f]))
  const x = files(a)
  const y = files(b)
  return [...new Set([...x.keys(), ...y.keys()])].sort().filter(p => {
    const f = x.get(p)
    const g = y.get(p)
    return !(f && g && f.link === g.link && f.exec === g.exec && (f.link !== undefined || readFileSync(join(a, p)).equals(readFileSync(join(b, p)))))
  })
}
// Its test files' paths, under test/.
const tests = d => walk(d, { skip: skipModule }).map(f => f.path).filter(p => p.startsWith('test/')).join('\n')

// A module's copy replaced whole by its repository: everything but its
// node_modules and .git removed, the repository copied in as is.
function replace (copyDir, repo) {
  for (const n of readdirSync(copyDir)) if (n !== 'node_modules' && n !== '.git') rmSync(join(copyDir, n), { recursive: true, force: true })
  copy(repo, copyDir, { skip: skipModule })
}

export async function moduleUpdate (exec, { args, flags }) {
  const [folder] = args
  const { modules } = flags
  const dry = flags['dry-run'] === true
  const all = await exec.step('read', a => `Read ${folder}: ${a.length} platform modules.`, () => boundary(folder, modules))
  const found = await exec.step('compare', f => `${f.length} of ${all.length} differ.`, () => all.map(m => ({ module: m, at: join(folder, 'modules', m), repo: join(modules, m) })).map(x => ({ ...x, files: differing(x.at, x.repo) })).filter(x => x.files.length))
  const stopped = found.filter(x => tests(x.at) !== tests(x.repo)).map(x => x.module)
  if (stopped.length) throw new Error(`Stopped: ${stopped.join(', ')}, a file added or removed under its test/: the package's tests need a task of their own first; nothing written.`)
  const lines = found.map(x => `${dry ? 'To replace' : 'Replaced'}: ${x.module}, ${x.files.length} ${x.files.length === 1 ? 'file differs' : 'files differ'}.`)
  if (!found.length) return answered(exec, 'same', `Same: the ${all.length} platform modules of ${folder} are their repositories in ${modules}.`)
  if (dry) return answered(exec, 'dryRun', [`Dry run: differs, ${found.length} of ${all.length} platform modules to replace by their repositories in ${modules}, nothing written.`, ...lines].join('\n'))
  await exec.step('write', `Replaced ${found.length} modules.`, () => { for (const x of found) replace(x.at, x.repo) })
  return answered(exec, 'differs', [`Differs: ${found.length} of ${all.length} platform modules replaced by their repositories in ${modules}.`, ...lines].join('\n'))
}
