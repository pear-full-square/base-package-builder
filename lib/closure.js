// What a set of modules runs on, all the way down: the modules they use
// (imported by name, or by a relative path into another module), and the
// third-party code they and those use (haiccing/base-docs-package,
// "Modules": the two layers a package carries): package-assemble.js
// working a package's set out from the root its modules are developed in.
// Bare's own modules only.
//   closure({ modules, third, start, also, omit })
//     modules  Map name -> { path, dir }: the root's modules (path:
//              <org>/<module>; lib/layers.js, modulesOf or modulesIn)
//     third    the folder of third-party code (node_modules)
//     start    paths of modules
//     also     third-party names to carry too (what a package's own tests
//              use: brittle)
//     omit     third-party names not carried, nor what only they bring (code
//              loaded only on demand: brittle's coverage, bare-cov)
//   -> { modules: [path...], thirdParty: [name...], missing: [{ from, name }...] }
//   KINDS  the kinds of dependency a package.json declares, read here
// Read: every .js/.mjs/.cjs file of a module (its tests included: a module
// is tested within its package), and its package.json's dependencies of
// every kind. A name neither a module nor in `third` is a built-in or
// missing: it is reported, not guessed.
import { readFileSync, readdirSync, existsSync, lstatSync } from 'bare-fs'
import { join, dirname, resolve, relative, sep } from 'bare-path'

// (not a method called import or require: x.import('name'))
const SPEC = /(?:\bfrom\s*|(?<!\.)\bimport\s*\(\s*|\bimport\s+|(?<!\.)\brequire\s*\(\s*)(['"])([^'"\n]+)\1/g
// The kinds of dependency a module's package.json declares (package-assemble.js
// reads its record's where from by them too).
export const KINDS = ['dependencies', 'optionalDependencies', 'peerDependencies', 'devDependencies']

// catch: no package.json that reads there: null, for the caller to go on without
const readJson = f => { try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return null } }
const pkgName = spec => spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]

function sources (dir) {
  const out = []
  const visit = d => {
    for (const n of readdirSync(d)) {
      if (n === 'node_modules' || n === '.git') continue
      const p = join(d, n)
      const st = lstatSync(p)
      if (st.isDirectory()) visit(p)
      else if (/\.(m|c)?js$/.test(n)) out.push(p)
    }
  }
  visit(dir)
  return out
}

export function closure ({ modules, third, start, also = [], omit = [] }) {
  const byPath = new Map([...modules.values()].map(m => [m.path, m]))
  const dirs = [...modules.values()].map(m => [resolve(m.dir) + sep, m.path])
  const seen = new Set()
  const thirdSeen = new Set()
  const missing = []
  const queue = [...start]
  const addThird = name => { if (!thirdSeen.has(name) && !omit.includes(name)) { thirdSeen.add(name); thirdQueue.push(name) } }
  const thirdQueue = []
  for (const n of also) if (existsSync(join(third, n))) addThird(n); else missing.push({ from: '(also)', name: n })
  while (queue.length) {
    const path = queue.shift()
    if (seen.has(path)) continue
    const m = byPath.get(path)
    if (!m) { missing.push({ from: '(start)', name: path }); continue }
    seen.add(path)
    const pj = readJson(join(m.dir, 'package.json')) || {}
    const names = new Set(Object.keys(Object.assign({}, ...KINDS.map(k => pj[k] || {}))))
    // Development dependencies only where they are there (a module's tooling
    // is not its code): never reported missing.
    const optional = new Set(Object.keys(pj.devDependencies || {}))
    for (const f of sources(m.dir)) {
      for (const [, , spec] of readFileSync(f, 'utf8').matchAll(SPEC)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(spec) || spec.startsWith('/') || spec.includes('${')) continue
        if (spec.startsWith('.')) {
          const target = resolve(dirname(f), spec)
          const hit = dirs.find(([d]) => target.startsWith(d))
          if (hit && hit[1] !== path) queue.push(hit[1])
          continue
        }
        names.add(pkgName(spec))
      }
    }
    for (const name of names) {
      if (modules.has(name)) { queue.push(modules.get(name).path); continue }
      if (existsSync(join(third, name)) && !lstatSync(join(third, name)).isSymbolicLink()) addThird(name)
      else if (!optional.has(name)) missing.push({ from: path, name })
    }
  }
  // Third-party: each package's own dependencies, and those of the packages
  // nested in it, resolved as Node does (nearest node_modules first); what
  // resolves to the top level is added.
  const top = resolve(third)
  while (thirdQueue.length) {
    const name = thirdQueue.shift()
    const pkgs = [join(top, name)]
    for (let i = 0; i < pkgs.length; i++) {
      const nm = join(pkgs[i], 'node_modules')
      if (existsSync(nm)) for (const n of readdirSync(nm)) {
        if (n.startsWith('.')) continue
        for (const s of n.startsWith('@') ? readdirSync(join(nm, n)).map(x => `${n}/${x}`) : [n]) if (existsSync(join(nm, s, 'package.json'))) pkgs.push(join(nm, s))
      }
    }
    for (const p of pkgs) {
      const pj = readJson(join(p, 'package.json')) || {}
      for (const dep of Object.keys(Object.assign({}, pj.dependencies, pj.optionalDependencies, pj.peerDependencies))) {
        // Nearest first: inside this package's own nesting, then the top.
        let d = p; let carried = false
        for (;;) {
          if (existsSync(join(d, 'node_modules', dep))) { carried = true; break }
          const rel = relative(top, d).split(sep).join('/')
          const i = rel.lastIndexOf('/node_modules/')
          if (i < 0) break
          d = join(top, rel.slice(0, i))
        }
        if (carried || omit.includes(dep)) continue
        if (existsSync(join(top, dep))) addThird(dep)
        else if (!pj.optionalDependencies?.[dep] && !pj.peerDependencies?.[dep]) missing.push({ from: name, name: dep })
      }
    }
  }
  return { modules: [...seen].sort(), thirdParty: [...thirdSeen].sort(), missing }
}
