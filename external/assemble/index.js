// assemble: package/assemble, a package's modules assembled into its folder
// (README.md beside it; haiccing/base-docs-package, "What a package is":
// modules/ once, at the package's top): from the modules its package.json
// names (`modules`), what they run on, all the way down (lib/closure.js),
// from a root (its package.json's workspaces, its node_modules, its
// assemble options):
//   <package>/modules/<org>/<module>/   the modules, each its repository as
//                                       is (committed)
//   <package>/modules/node_modules/     the third-party code, links to the
//                                       modules by name (not committed:
//                                       node_modules is ignored; written
//                                       with the package)
//   <package>/modules/third-party.json  the record: the platforms, the
//                                       omitted, and each, its name,
//                                       licence and where from (resolved:
//                                       npm, an alias's real package by
//                                       name, or github:<org>/<repo>); no
//                                       version, commit or integrity
// What was there is replaced. Its main.js, the fixed dispatcher, the
// package's own dispatcher/main.js copied, its handler mapping,
// handlers/mapping/mapping.json, generated from every action's record,
// protocols/<protocol>/<action>/action.json, its own and its bases' as its
// base update brought them (lib/dispatcher.js), its bags' index,
// test/bags.json, every bag's name and its folders (lib/bags.js), every
// page's ## Links from the pages below it, its ## See also refreshed,
// modules/README.md written with the modules (lib/links.js), and its
// include file last, include.js, every own .js file imported, sorted
// (lib/include.js). Its mapping checked first, against the modules it will
// carry from the root: an action's folder without its record, or a
// malformed entry, refused, thrown, nothing written. A package that
// declares handlers/mapping/ owned keeps its mapping as written, checked
// alike, its action folders not read.
//   package/assemble <package folder> [--root=<folder>]
//     --root   the root the modules and the third-party code are taken
//              from, and the platforms (lib/layers.js, platformsOf); the
//              current folder by default
// A dry run: what it would write, said, nothing written. Its record, {
// modules, thirdParty, unresolved }, the result of its step assemble
// (package-assemble.js prints it). assemblyOf({ folder, root }), what it
// would write, its mapping generated and checked, and writeAssembly(a), written ->
// its record: shared with test.
import { readFileSync, writeFileSync, existsSync, mkdirSync, symlinkSync, chmodSync, rmSync, readdirSync, statSync } from 'bare-fs'
import { join, dirname, resolve, relative } from 'bare-path'
import { closure, KINDS } from '../../lib/closure.js'
import { modulesOf, skipModule, skipThirdParty, platformsOf } from '../../lib/layers.js'
import { copy } from '../../lib/copy.js'
import { copyMain, checkMapping, checkEntries, mappingFrom, writeMapping, ownsMapping, recordPath, refusedLine, DISPATCHER } from '../../lib/dispatcher.js'
import { writeInclude } from '../../lib/include.js'
import { writeBags } from '../../lib/bags.js'
import { writeLinks, writeModulesPage } from '../../lib/links.js'
import { answered } from '../compare/index.js'

const USAGE = 'usage: assemble <package folder> [--root=<folder>]'
const readJson = f => JSON.parse(readFileSync(f, 'utf8'))
const isFile = p => existsSync(p) && statSync(p).isFile()
// An alias only when carried third-party code imports it by that name: the
// closure again with those, until nothing new is imported.
const SPEC = /(?:\bfrom\s*|(?<!\.)\bimport\s*\(\s*|(?<!\.)\brequire\s*\(\s*)(['"])([^'"\n]+)\1/g
function jsFiles (dir) {
  const out = []
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n === 'test' || n === '.bin') continue
    const p = join(dir, n)
    const s = statSync(p)
    if (s.isDirectory()) out.push(...jsFiles(p)); else if (/\.(c|m)?js$/.test(n)) out.push(p)
  }
  return out
}

// The boundary, checked once: the package folder a package with its
// dispatcher (dispatcher/main.js, its base folder, taken by its base
// update), the root a root (its package.json). -> both, resolved.
function boundary (folder, root = '.') {
  if (typeof folder !== 'string' || typeof root !== 'string') throw new Error(USAGE)
  if (!isFile(join(folder, 'package.json'))) throw new Error(`Refused: ${folder}, not a package.`)
  if (!isFile(join(folder, DISPATCHER))) throw new Error(`Refused: ${folder}, no ${DISPATCHER}: its base folders not taken, its base update first.`)
  if (!isFile(join(root, 'package.json'))) throw new Error(`Refused: ${root}, not a root.`)
  return { folder: resolve(folder), root: resolve(root) }
}

// What the assembly would write: the closure of the package's modules from
// the root, its options, its mapping generated from its records (null:
// owned, kept as written) and checked against what it will carry (refused:
// thrown). -> { pkg, dev, modules, platforms, omit, set, mapping }.
export function assemblyOf ({ folder, root }) {
  const pkg = folder
  const dev = root
  const start = readJson(join(pkg, 'package.json')).modules || []
  // The root's modules, by the name they are imported by: its workspaces.
  const modules = modulesOf(dev)
  // The platforms it is built for: the root's assemble.platforms, given by
  // the task layer, the package's own not read (lib/layers.js, platformsOf).
  const platforms = platformsOf(dev)
  // brittle (the package's tests run on it) and the root's aliases for
  // Node's built-ins (third-party code imports them by those names: carried
  // only when it does, below).
  const top = readJson(join(dev, 'package.json'))
  const aliases = Object.entries(top.dependencies || {}).filter(([, v]) => String(v).startsWith('npm:')).map(([k]) => k)
  const imported = thirdParty => {
    const found = new Set()
    for (const t of thirdParty) for (const f of jsFiles(join(dev, 'node_modules', t))) for (const [, , spec] of readFileSync(f, 'utf8').matchAll(SPEC)) if (aliases.includes(spec.split('/')[0])) found.add(spec.split('/')[0])
    return [...found]
  }
  // The assembly's options: the root's default (package.json, assemble),
  // the package's own replacing it (try and see: its validate proves it).
  // omit: third-party code not carried.
  const options = { ...(top.assemble || {}), ...(readJson(join(pkg, 'package.json')).assemble || {}) }
  const omit = options.omit || []
  let also = ['brittle']
  let set = closure({ modules, third: join(dev, 'node_modules'), start, also, omit })
  for (;;) {
    const more = imported(set.thirdParty).filter(a => !also.includes(a))
    if (!more.length) break
    also = [...also, ...more]
    set = closure({ modules, third: join(dev, 'node_modules'), start, also, omit })
  }
  // Its mapping, generated or owned, checked before anything is written: a
  // handler's module one it will carry, read from the root.
  const byPath = new Map([...modules.values()].map(m => [m.path, m]))
  const moduleOf = p => set.modules.includes(p) ? byPath.get(p).dir : null
  if (ownsMapping(pkg)) {
    const { problems } = checkMapping(pkg, moduleOf)
    if (problems.length) throw new Error(refusedLine(problems))
    return { pkg, dev, modules, byPath, platforms, omit, set, mapping: null }
  }
  const generated = mappingFrom(pkg)
  const { entries, problems } = checkEntries(generated.mapping, moduleOf, recordPath)
  if (generated.problems.length || problems.length) throw new Error(refusedLine([...generated.problems, ...problems]))
  const mapping = Object.fromEntries(entries.map(e => [`${e.protocol}/${e.action}`, e]))
  return { pkg, dev, modules, byPath, platforms, omit, set, mapping }
}

// The assembly written: modules/, its record and its page, then its
// main.js, its mapping (generated, an owned one left as it is), its bags'
// index, every page's menu and its include file. -> its record,
// { modules, thirdParty, unresolved }.
export function writeAssembly ({ pkg, dev, modules, byPath, platforms, omit, set, mapping }) {
  const out = join(pkg, 'modules')
  rmSync(out, { recursive: true, force: true })
  // Each module its repository as is: its code, pages, LICENSE and
  // state; left out only what is not the repository's (skipModule: its git
  // store, an installed node_modules/, what a run leaves at its top).
  for (const p of set.modules) copy(byPath.get(p).dir, join(out, p), { skip: skipModule })
  for (const t of set.thirdParty) copy(join(dev, 'node_modules', t), join(out, 'node_modules', t), { skip: skipThirdParty(platforms) })
  for (const [n, m] of modules) {
    if (!set.modules.includes(m.path)) continue
    const link = join(out, 'node_modules', n)
    mkdirSync(dirname(link), { recursive: true })
    symlinkSync(relative(dirname(link), join(out, m.path)), link)
  }
  // Each omitted module a stub in its place: code that loads it on demand
  // still resolves when the bundle is linked; used, it says it was omitted.
  for (const name of omit) {
    const d = join(out, 'node_modules', name)
    mkdirSync(d, { recursive: true })
    writeFileSync(join(d, 'package.json'), JSON.stringify({ name, version: '0.0.0-omitted', main: 'index.js' }, null, 2) + '\n')
    writeFileSync(join(d, 'index.js'), `module.exports = function omitted () { throw new Error('${name}: omitted from this package (its assemble options)') }\n`)
  }
  for (const p of platforms) {
    const rt = join(out, 'node_modules', `bare-runtime-${p}`, 'bin', 'bare')
    if (existsSync(rt)) chmodSync(rt, 0o755)
  }
  // The record: each third-party module its name, its licence (the
  // installed copy's) and where from: a direct dependency's from the
  // spec a carried module declares (github:<org>/<repo>, its #<commit> not
  // recorded), an alias's its real package, the installed copy's name
  // where it differs from the entry's; npm otherwise. No lockfile read.
  const declared = new Map()
  for (const p of set.modules) {
    const mj = readJson(join(byPath.get(p).dir, 'package.json'))
    for (const k of KINDS) for (const [n, v] of Object.entries(mj[k] || {})) if (!declared.has(n)) declared.set(n, String(v))
  }
  const record = set.thirdParty.map(t => {
    const pj = readJson(join(dev, 'node_modules', t, 'package.json'))
    const spec = declared.get(t) || ''
    const resolved = spec.startsWith('github:') ? spec.split('#')[0] : pj.name && pj.name !== t ? pj.name : 'npm'
    return { name: t, license: pj.license || null, resolved }
  })
  writeFileSync(join(out, 'third-party.json'), JSON.stringify({ platforms, omitted: omit, modules: record }, null, 2) + '\n')
  // Its page, written with the modules: a line a module (lib/links.js).
  writeModulesPage(pkg, { modules: set.modules, thirdParty: record.length, platforms })
  // Its main.js, the fixed dispatcher: its dispatcher/main.js copied; its
  // mapping generated (lib/dispatcher.js); its bags' index (lib/bags.js);
  // every page's ## Links, its ## See also refreshed (lib/links.js); then its include file, every own
  // .js file imported (lib/include.js).
  copyMain(pkg)
  if (mapping) writeMapping(pkg, mapping)
  writeBags(pkg)
  writeLinks(pkg)
  writeInclude(pkg)
  return { modules: set.modules, thirdParty: set.thirdParty.length, unresolved: set.missing.map(m => `${m.from}: ${m.name}`) }
}

export async function assemble (exec, { args, flags }) {
  const [folder] = args
  const dry = flags['dry-run'] === true
  const at = await exec.step('read', `Read ${folder}.`, () => boundary(folder, flags.root))
  const a = await exec.step('closure', a => `${a.set.modules.length} modules, ${a.set.thirdParty.length} third-party, its mapping ${a.mapping ? 'generated and' : 'owned,'} checked.`, () => assemblyOf(at))
  const counted = `${a.set.modules.length} ${a.set.modules.length === 1 ? 'module' : 'modules'} and ${a.set.thirdParty.length} third-party`
  const modules = a.set.modules.map(m => `Module: ${m}`)
  if (dry) return answered(exec, 'dryRun', [`Dry run: modules/, ${counted}, its record and its page, main.js, ${a.mapping ? 'handlers/mapping/mapping.json, ' : ''}test/bags.json, every page's ## Links, its ## See also refreshed, and include.js to write into ${at.folder}, nothing written.`, ...modules].join('\n'))
  const r = await exec.step('assemble', `Wrote modules/, main.js, ${a.mapping ? 'handlers/mapping/mapping.json, ' : ''}test/bags.json, every page's ## Links, its ## See also refreshed, and include.js into ${at.folder}.`, () => writeAssembly(a))
  return answered(exec, 'assembled', [`Assembled: ${at.folder}, ${counted}.`, ...modules, ...r.unresolved.map(u => `Unresolved: ${u}`)].join('\n'))
}
