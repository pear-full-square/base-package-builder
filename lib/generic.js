// The generic layer: the builder's base layer of a package, the paths a
// package cloned from the builder package holds as the builder's
// (README.md, "Builder and package"); everything else the package's
// specific layer, or the builder's generated output. A package's two
// layers checked disjoint by a diff of its folder against the builder
// package's, over these paths:
//   LAYER            its paths: a file, or a folder (ending /) and all below it
//   GENERIC          the generic tests, a folder each in test/generic/
//   MODULES          the modules it carries, <org>/<module>
//   onGeneric(path)  whether a path (from the package's folder) is the
//                    generic layer's
//   genericOf(dir)   the generic layer's files a folder holds, paths from it
//   ownOf(dir)       the names of a package's specific layer a generic file
//                    must not name: its own tests, its name
//   disjoint(dir, builder)  a package's folder against the builder
//                    package's: [<problem>]
import { readFileSync, readdirSync, statSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'

export const GENERIC = ['info', 'code', 'mrepo', 'package', 'modules', 'info-in-situ', 'mrepo-in-situ']
export const MODULES = [
  'pear-full-square/base-package-builder',
  'pear-full-square/base-engineering-platform',
  'pear-full-square/mrepo-base-info',
  'pear-full-square/pkgm-base-check'
]
export const LAYER = [
  'LICENSE',
  'test/README.md',
  'test/run.js',
  'test/validate.json',
  'test/validate-in-situ.json',
  'test/full.json',
  'test/generic/',
  'test-reports/README.md',
  ...MODULES.map(m => `modules/${m}/`)
]

export const onGeneric = path => LAYER.some(s => s.endsWith('/') ? path.startsWith(s) : path === s)

// Every file below a folder of a package, as paths from the package's
// folder, in name order.
function filesBelow (dir, at) {
  if (!existsSync(join(dir, at))) return []
  return readdirSync(join(dir, at)).sort().flatMap(n => {
    const p = `${at}/${n}`
    return statSync(join(dir, p)).isDirectory() ? filesBelow(dir, p) : [p]
  })
}

export const genericOf = dir => LAYER.flatMap(s => s.endsWith('/') ? filesBelow(dir, s.slice(0, -1)) : existsSync(join(dir, s)) ? [s] : [])

// Its own tests (test/specific/<name>, and the old layout's in test/ that
// are not a generic test's) and its name, the generic layer's modules'
// names aside (the builder package is named as its module).
export function ownOf (dir) {
  const dirs = at => existsSync(join(dir, at)) ? readdirSync(join(dir, at)).filter(n => statSync(join(dir, at, n)).isDirectory()) : []
  const pj = existsSync(join(dir, 'package.json')) ? JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) : {}
  const names = [...dirs('test/specific'), ...dirs('test').filter(n => n !== 'generic' && n !== 'specific' && !GENERIC.includes(n)), pj.name]
  return [...new Set(names.filter(n => typeof n === 'string' && n && !MODULES.some(m => m.endsWith(`/${n}`))))].sort()
}

// A name in a path form only: a whole segment with a slash beside it
// (specific/<name>, <org>/<name>, <name>/), never a word of the text.
const escaped = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const names = (text, n) => new RegExp(`(?<![\\w-])${escaped(n)}/|/${escaped(n)}(?![\\w-])`).test(text)

// A package's folder against the builder package's, over the generic
// layer: a generic path differing (not there, or not the builder's byte
// for byte; a module not there said once); a file of its own on a generic
// path; a generic file naming its specific layer, in a path form (the
// modules aside: code carried, compared byte for byte). -> [<problem>],
// none expected.
export function disjoint (dir, builder) {
  const out = []
  const theirs = genericOf(builder)
  const ours = genericOf(dir)
  const gone = MODULES.filter(m => existsSync(join(builder, 'modules', m)) && !existsSync(join(dir, 'modules', m)))
  for (const m of gone) out.push(`modules/${m}/: not there, a generic module`)
  for (const p of theirs) {
    if (gone.some(m => p.startsWith(`modules/${m}/`))) continue
    if (!ours.includes(p)) out.push(`${p}: not there, a generic path`)
    else if (!readFileSync(join(dir, p)).equals(readFileSync(join(builder, p)))) out.push(`${p}: not the builder's, a generic path changed`)
  }
  for (const p of ours) if (!theirs.includes(p)) out.push(`${p}: the package's own on a generic path`)
  const own = ownOf(dir)
  for (const p of ours.filter(p => !p.startsWith('modules/'))) {
    const text = readFileSync(join(dir, p), 'utf8')
    for (const n of own) if (names(text, n)) out.push(`${p}: a generic file naming the package's own ${n}`)
  }
  return out
}
