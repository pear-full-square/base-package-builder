// A package's folders and their owners down its base chain, and the base
// folders it pushes and takes (README.md, "Packages and bases";
// protocols/bundle/README.md, "Base folders"). A path is from the package's
// top, a folder's without its trailing /; a package's declaration, its
// package.json's owns, a folder each, its trailing / or not.
//   chainOf(pj, read)      the base chain from a package.json down:
//                          [{ name, owns }], the package first; read(base)
//                          gives a base's package.json by its
//                          <org>/<package>, null where there is none
//   holdsBase(pj, dir)     whether a folder holds the repository a
//                          package.json's base names: <org>/<package>, the
//                          folder's package.json named <package>
//   ownerOf(folder, chain) a named folder's owner: the first of the chain
//                          declaring it or a named ancestor, the root ('')
//                          the package's own; modules/ apart: null
//   ownersOf(dir, chain)   every named folder of a package's folder and its
//                          owner: { owners: { <folder>: <name> }, refused:
//                          [<folder>] }, refused the folders none owns
//   filesOf(dir)           a repository copy's files, { <path>: bytes },
//                          .git and node_modules aside
//   inBase(path, owns)     whether a file is in the base folders: in a
//                          folder, not modules/, under no folder the package
//                          declares owned
//   changes(from, to, owns, whole)  the base folders from one tree to
//                          another (each { <path>: bytes }): { added,
//                          removed, changed }, each [<path>] sorted; a
//                          folder from does not carry left as it is in to,
//                          not compared, unless from is whole (a base's
//                          whole repository): then every base folder of to;
//                          a page's ## See also not compared
//   hidden(from, to, owns) the folders the package declares owned that to
//                          has, where the two differ, a page's ## See also
//                          not compared: [<folder>] sorted
//   writeChanges(dir, from, d)  those changes written into a folder: each
//                          file added or changed as from holds it, each
//                          removed deleted; a page with the ## See also it
//                          has there, none where it is new
import { readFileSync, writeFileSync, readdirSync, lstatSync, existsSync, mkdirSync, rmSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { readSeeAlso, withSeeAlso, withoutSeeAlso } from '../internal/see-also/index.js'
import { isPage } from '../internal/page/index.js'

// A declaration's folders, without their trailing /.
const declared = owns => (owns ?? []).map(f => f.replace(/\/+$/, ''))
// A folder and its named ancestors, the folder first: a/b/c, a/b, a.
const upward = folder => folder.split('/').map((_, i, s) => s.slice(0, s.length - i).join('/'))
const under = (path, folder) => path.startsWith(`${folder}/`)
const isModules = path => path === 'modules' || under(path, 'modules')
const aside = name => name === '.git' || name === 'node_modules'

export function chainOf (pj, read) {
  const chain = []
  for (let at = pj; at; at = at.base ? read(at.base) : null) chain.push({ name: at.name, owns: declared(at.owns) })
  return chain
}

export function holdsBase (pj, dir) {
  const m = /^[a-z0-9-]+\/([a-z0-9-]+)$/.exec(pj?.base ?? '')
  if (!m || !existsSync(join(dir, 'package.json'))) return false
  // catch: a package.json that does not read: not the base's
  try { return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).name === m[1] } catch { return false }
}

export function ownerOf (folder, chain) {
  if (isModules(folder)) return null
  if (folder === '') return chain[0].name
  for (const f of upward(folder)) {
    const owner = chain.find(p => p.owns.includes(f))
    if (owner) return owner.name
  }
  return null
}

// Every named folder under a folder, in name order: .git and node_modules
// aside, modules/ apart.
function foldersOf (dir, at = '') {
  return readdirSync(join(dir, at)).sort().flatMap(n => {
    const p = at ? `${at}/${n}` : n
    if (aside(n) || isModules(p) || !lstatSync(join(dir, p)).isDirectory()) return []
    return [p, ...foldersOf(dir, p)]
  })
}

export function ownersOf (dir, chain) {
  const owners = {}
  const refused = []
  for (const f of foldersOf(dir)) {
    const owner = ownerOf(f, chain)
    if (owner) owners[f] = owner
    else refused.push(f)
  }
  return { owners, refused }
}

export function filesOf (dir, at = '') {
  const out = {}
  if (!existsSync(join(dir, at))) return out
  for (const n of readdirSync(join(dir, at)).sort()) {
    const p = at ? `${at}/${n}` : n
    if (aside(n)) continue
    const st = lstatSync(join(dir, p))
    if (st.isDirectory()) Object.assign(out, filesOf(dir, p))
    else if (st.isFile()) out[p] = readFileSync(join(dir, p))
  }
  return out
}

export function inBase (path, owns) {
  if (!path.includes('/') || isModules(path)) return false
  return !declared(owns).some(f => under(path, f))
}

// Whether a tree's paths carry a file's folder: a file in it, at any depth.
const carries = (paths, path) => {
  const folder = path.slice(0, path.lastIndexOf('/'))
  return paths.some(p => under(p, folder))
}

// Whether a file is the same in two trees, a page's ## See also set aside.
const same = (path, a, b) => a.equals(b) || (isPage(path) && withoutSeeAlso(a.toString()) === withoutSeeAlso(b.toString()))

export function changes (from, to, owns, whole = false) {
  const source = Object.keys(from).filter(p => inBase(p, owns))
  const target = Object.keys(to).filter(p => inBase(p, owns) && (whole || carries(source, p)))
  const there = new Set(target)
  const here = new Set(source)
  return {
    added: source.filter(p => !there.has(p)).sort(),
    removed: target.filter(p => !here.has(p)).sort(),
    changed: source.filter(p => there.has(p) && !same(p, from[p], to[p])).sort()
  }
}

export function hidden (from, to, owns) {
  const below = (tree, f) => Object.keys(tree).filter(p => under(p, f)).sort()
  return declared(owns).filter(f => {
    const theirs = below(to, f)
    if (!theirs.length) return false
    const ours = below(from, f)
    return ours.length !== theirs.length || ours.some((p, i) => p !== theirs[i] || !same(p, from[p], to[p]))
  }).sort()
}

// A page as a tree holds it, with the ## See also of the file it goes over.
function withOwn (file, text) {
  return withSeeAlso(text, existsSync(file) ? readSeeAlso(readFileSync(file, 'utf8')) : [])
}

export function writeChanges (dir, from, d) {
  for (const p of [...d.added, ...d.changed]) {
    const file = join(dir, p)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, isPage(p) ? withOwn(file, from[p].toString()) : from[p])
  }
  for (const p of d.removed) rmSync(join(dir, p))
}
