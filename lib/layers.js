// The two layers a package carries (haiccing/base-docs-package, "Modules"),
// as a root gives them: its modules, and the third-party code they use.
//   modulesOf(root)       the root's modules, by the name they are imported
//                         by: its package.json's workspaces, each
//                         { path: <org>/<module>, dir }; what the closure
//                         takes (lib/closure.js)
//   modulesIn(modulesDir) the modules in a package's (or a repository's)
//                         modules/, the same
//   skipModule            what of a module is not copied into a package
//                         (lib/walk.js, walk's skip): not the repository's
//   skipThirdParty(platforms)  what of third-party code is not: as shipped,
//                         the platforms' prebuilds only
//   platformsOf(root)     the platforms a package is built for: the root's
//                         package.json's assemble.platforms, given by the
//                         task layer; where the root has none,
//                         base-engineering-platform's PLATFORMS
// Read by package-assemble.js, package-bundle.js and external/validate.
import { readFileSync, readdirSync, existsSync, lstatSync } from 'bare-fs'
import { join } from 'bare-path'
import { PLATFORMS } from 'base-engineering-platform'

const readJson = f => JSON.parse(readFileSync(f, 'utf8'))
// catch: no package.json that reads there: null, for the caller to go on without
const readJsonOrNull = f => { try { return readJson(f) } catch { return null } }

export function modulesOf (root) {
  const modules = new Map()
  for (const f of readJson(join(root, 'package.json')).workspaces || []) {
    if (!existsSync(join(root, f, 'package.json'))) continue
    modules.set(readJson(join(root, f, 'package.json')).name || f.split('/')[1], { path: f, dir: join(root, f) })
  }
  return modules
}

// The modules in a package's (or a repository's) modules/: <org>/<module>
// folders with a package.json, by the name they are imported by.
export function modulesIn (modulesDir) {
  const modules = new Map()
  if (!existsSync(modulesDir)) return modules
  for (const org of readdirSync(modulesDir)) {
    if (org === 'node_modules' || !lstatSync(join(modulesDir, org)).isDirectory()) continue
    for (const mod of readdirSync(join(modulesDir, org))) {
      const pj = readJsonOrNull(join(modulesDir, org, mod, 'package.json'))
      if (pj) modules.set(pj.name || mod, { path: `${org}/${mod}`, dir: join(modulesDir, org, mod) })
    }
  }
  return modules
}

// Not a module's, so not copied into a package ((relative path, base name)
// -> whether): its dependencies, git, and what a run leaves at its top, a
// record/ or a log.
export const skipModule = (r, base) => base === 'node_modules' || base === '.git' || r === 'record' || r === 'log'

// Third-party code as shipped: no tests, no .bin, the platforms' prebuilds
// only. -> walk's skip.
export const skipThirdParty = platforms => (r, base) => base === 'test' || base === '.bin' || (r.split('/').at(-2) === 'prebuilds' && !platforms.includes(base))

// The platforms, as Bare names them (<os>-<arch>): the root's, or the
// release's where it has none.
export const platformsOf = root => readJson(join(root, 'package.json')).assemble?.platforms ?? PLATFORMS
