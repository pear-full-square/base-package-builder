// bundle: package/bundle, a package written as a Bare bundle into a sources
// folder, by organisation (README.md beside it; the root's sources/ by
// default):
//   <out>/<org>/<repo>.bundle     the package, packed from its include file
//                                 (include.js, written at assembly), its main
//                                 set back to its dispatcher (main.js, the
//                                 fixed one, copied at assembly): every own
//                                 .js file and what it reaches, as code
//                                 (bare-pack: resolutions fixed, paths
//                                 canonicalised), and every other file of the
//                                 package (its mrepo/, its data) as files;
//                                 of its third-party code
//                                 only what was reached, and each reached
//                                 module's licence files (isLicence: the files
//                                 at its top whose name begins licence, license
//                                 or notice, any case), from its assembled
//                                 copy; an omitted module's stub left out
//   <out>/addons/<sha256>         its native addons, offloaded, shared: the
//                                 bundle names each /../../addons/<sha256>
//                                 (two levels up from the bundle file), for
//                                 every platform of the root's
//                                 (lib/layers.js, platformsOf), or the
//                                 hosts given: an addon's
//                                 resolution a condition a platform, Bare
//                                 choosing its own when it runs
//   <out>/<org>/manifest.json     each bundle: its file, its id, its sha256,
//                                 its size, its main, its entry points, its addons, the commit it
//                                 was made from (the root's HEAD), the Bare it was made on; and
//                                 its content: a hash of everything in it but
//                                 its test reports (test-reports/<name>/<name>.json, <name>.md), what
//                                 a test report certifies: the same before and
//                                 after the report is added (package/test)
// Unsigned for now. The package's modules/ assembled first
// (package/assemble).
//   package/bundle <package folder> [--out=<folder>] [--org=<org>] [--root=<folder>] [--hosts=<platform>,...]
//     --org     its organisation; by default its folder's, the folder the
//               package's folder is in
//     --root    the root its commit and its platforms are read from, its
//               sources/ the default out; the current folder by default
//     --hosts   the platforms its addons are resolved for; the root's by
//               default (its package.json's assemble.platforms)
// Its handler mapping checked first: refused, thrown, nothing written. A dry
// run: what it would write, said, nothing written. Its manifest entry the
// result of its step bundle (package-bundle.js prints it).
// bundlePackage({ folder, out, org, root, hosts }) -> its manifest entry;
// optionsOf(folder, flags), the boundary, and mappingChecked(folder): shared
// with test; packageFiles(folder): the package's own files a bundle holds, shared with
// diff; isLicence(name), thirdPartyOf(key): the licence rule, shared with
// validate and diff; orgOf(folder): a package's organisation, shared with
// test and diff; isReport(path), contentOf(bundle, addons).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, lstatSync, realpathSync, existsSync, statSync } from 'bare-fs'
import { join, resolve, basename, dirname } from 'bare-path'
import { pathToFileURL, fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import crypto from 'bare-crypto'
import pack from 'bare-pack'
import traverse from 'bare-module-traverse'
import bundleId from 'bare-bundle-id'
import { platformsOf } from '../../lib/layers.js'
import { checkMapping, refusedLine, MAIN } from '../../lib/dispatcher.js'
import { INCLUDE } from '../../lib/include.js'
import { answered } from '../compare/index.js'

const USAGE = 'usage: bundle <package folder> [--out=<folder>] [--org=<org>] [--root=<folder>] [--hosts=<platform>,...]'
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
const readJson = f => JSON.parse(readFileSync(f, 'utf8'))
const isFile = p => existsSync(p) && statSync(p).isFile()

// Every file of a folder, as paths relative to it, in name order.
function files (dir, at = '') {
  return readdirSync(join(dir, at)).sort().flatMap(n => {
    const p = at ? `${at}/${n}` : n
    const s = lstatSync(join(dir, p))
    return s.isDirectory() ? files(dir, p) : s.isFile() ? [p] : []
  })
}

// The package's own files a bundle holds, paths relative to it, in name
// order: all but its third-party code (modules/node_modules/, only what
// is reached bundled) and *.bare.
export const packageFiles = folder => files(folder).filter(p => !p.startsWith('modules/node_modules/') && !p.endsWith('.bare'))

const ENTRIES = ['run', 'deploy', 'protocol']

// A package's organisation: the folder its folder is in.
export const orgOf = folder => basename(dirname(resolve(folder)))

// A test report in a package: a name's folder, test-reports/<name>/, its
// <name>.json and the same to read, <name>.md (not test-reports/README.md).
export const isReport = path => /^\/?test-reports\/([^/]+)\/\1\.(json|md)$/.test(path)

// A licence file of a third-party module, by its name, at the module's top:
// LICENSE, LICENSE-MIT, licence.txt, NOTICE.md.
export const isLicence = name => /^(licen[cs]e|notice)/i.test(name)

// The third-party module a bundle's file is of (/modules/node_modules/<m>/...,
// <m> a name or @scope/name; a nested node_modules/ its own module,
// <m>/node_modules/<n>): <m>, or null for a file of no such module.
export function thirdPartyOf (key) {
  if (!key.startsWith('/modules/node_modules/')) return null
  const parts = key.slice('/modules/node_modules/'.length).split('/')
  let m = null
  for (let i = 0; ;) {
    const n = parts[i].startsWith('@') ? 2 : 1
    // no file below this name: a file of the module above
    if (parts.length <= i + n) return m
    m = (m ? `${m}/node_modules/` : '') + parts.slice(i, i + n).join('/')
    i += n
    if (parts[i] !== 'node_modules') return m
    i++
  }
}

// A bundle's content: a hash over its files (each its path and its bytes'
// hash, in path order), its resolutions and its addons, its test reports
// left out.
export function contentOf (bundle, addons) {
  const h = crypto.createHash('sha256')
  for (const key of Object.keys(bundle.files).sort()) {
    if (isReport(key)) continue
    h.update(`${key}\0${sha256(bundle.read(key))}\n`)
  }
  h.update(JSON.stringify(bundle.resolutions))
  h.update(JSON.stringify([...new Set(addons)].sort()))
  return h.digest('hex')
}

export async function bundlePackage ({ folder, out, org = orgOf(folder), root = '.', hosts = platformsOf(root) }) {
  const repo = basename(folder)
  // Packed from the package's include file (include.js, written at
  // assembly: every own .js file imported), so every file is packed with
  // its imports resolved; the bundle's main then set back to the package's
  // dispatcher (main.js, the fixed one, copied at assembly): run when
  // started as the program; on import, nothing runs. include.js never run.
  // Its entry points, recorded: run, deploy, protocol.
  const entries = ENTRIES.filter(e => existsSync(join(folder, `${e}.js`)))
  mkdirSync(join(out, 'addons'), { recursive: true })
  mkdirSync(join(out, org), { recursive: true })
  const base = pathToFileURL(folder.endsWith('/') ? folder : folder + '/')
  const addons = []
  // catch: a file not there: null, the traversal going on without it
  const readModule = url => { try { return readFileSync(fileURLToPath(url)) } catch { return null } }
  // modules/node_modules/<name> -> ../<org>/<module>: followed to the real
  // file, each module once in the bundle.
  // catch: nothing there to follow: the URL as it is
  const resolveModule = url => { try { return pathToFileURL(realpathSync(fileURLToPath(url))) } catch { return url } }
  const writeFile = (url, source) => {
    const hash = sha256(source)
    writeFileSync(join(out, 'addons', hash), source)
    addons.push(hash)
    return `/../../addons/${hash}`
  }
  // The URLs with a prefix (the traversal's probing: ./binding to ./binding.js).
  async function * listPrefix (url) {
    const path = fileURLToPath(url)
    const dir = path.endsWith('/') ? path : path.slice(0, path.lastIndexOf('/') + 1)
    let names = []
    // catch: no such folder: nothing with that prefix
    try { names = readdirSync(dir).sort() } catch { return }
    for (const n of names) {
      const p = dir + n
      if (!p.startsWith(path)) continue
      if (lstatSync(p).isDirectory()) { for (const f of files(p)) yield pathToFileURL(join(p, f)) } else yield pathToFileURL(p)
    }
  }
  const bundle = await pack(new URL(INCLUDE, base), { base, hosts, offload: { addons: true }, resolve: traverse.resolve.bare }, readModule, listPrefix, resolveModule, writeFile)
  bundle.main = `/${MAIN}`
  // The rest of the package as files: third-party code only as reached.
  for (const p of packageFiles(folder)) {
    if (!bundle.exists('/' + p)) bundle.write('/' + p, readFileSync(join(folder, p)))
  }
  // Each third-party module reached, its licence files, from the assembled
  // copy; an omitted module's stub (third-party.json's omitted) left out.
  const record = join(folder, 'modules', 'third-party.json')
  const omitted = existsSync(record) ? readJson(record).omitted ?? [] : []
  const reached = new Set(Object.keys(bundle.files).map(thirdPartyOf).filter(m => m && !omitted.includes(m.split('/node_modules/')[0])))
  for (const m of [...reached].sort()) {
    const dir = join(folder, 'modules', 'node_modules', m)
    for (const n of readdirSync(dir).sort()) {
      if (isLicence(n) && lstatSync(join(dir, n)).isFile() && !bundle.exists(`/modules/node_modules/${m}/${n}`)) bundle.write(`/modules/node_modules/${m}/${n}`, readFileSync(join(dir, n)))
    }
  }
  bundle.id = bundleId(bundle).toString('hex')
  const bytes = bundle.toBuffer()
  const file = `${org}/${repo}.bundle`
  writeFileSync(join(out, file), bytes)
  const commit = spawnSync('git', ['-C', root, 'rev-parse', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }).stdout?.toString().trim() || null
  // docs: a documentation package (its package.json's docs): no structure laid in
  const docs = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')).docs === true
  const entry = { file, id: bundle.id, sha256: sha256(bytes), content: contentOf(bundle, addons), bytes: bytes.length, main: bundle.main, entries, docs, addons: [...new Set(addons)].sort(), commit, bare: Bare.version }
  const mf = join(out, org, 'manifest.json')
  const manifest = existsSync(mf) ? readJson(mf) : { packages: {} }
  manifest.packages[`${org}/${repo}`] = entry
  writeFileSync(mf, JSON.stringify(manifest, null, 2) + '\n')
  return entry
}

// The boundary, checked once: the package folder a package, the root a
// root (its package.json). -> the bundling's options, resolved.
export function optionsOf (folder, { out, org, root = '.', hosts } = {}) {
  if (typeof folder !== 'string' || [out, org, root, hosts].some(v => v !== undefined && typeof v !== 'string')) throw new Error(USAGE)
  const at = resolve(folder)
  const top = resolve(root)
  if (!isFile(join(at, 'package.json'))) throw new Error(`Refused: ${folder}, not a package.`)
  if (!isFile(join(top, 'package.json'))) throw new Error(`Refused: ${root}, not a root.`)
  return { folder: at, out: resolve(out ?? join(top, 'sources')), org: org ?? orgOf(at), root: top, hosts: hosts?.split(',').filter(Boolean) ?? platformsOf(top) }
}

// Its handler mapping, as the package carries it, part of the boundary:
// refused, thrown, nothing written.
export function mappingChecked (folder) {
  const { problems } = checkMapping(folder)
  if (problems.length) throw new Error(refusedLine(problems))
}

export async function bundle (exec, { args, flags }) {
  const [folder] = args
  const dry = flags['dry-run'] === true
  const o = await exec.step('read', `Read ${folder}, its mapping checked.`, () => { const o = optionsOf(folder, flags); mappingChecked(o.folder); return o })
  const file = `${o.org}/${basename(o.folder)}.bundle`
  if (dry) return answered(exec, 'dryRun', `Dry run: ${file}, its addons and its manifest entry to write into ${o.out}, nothing written.`)
  const entry = await exec.step('bundle', e => `Wrote ${e.file}, ${e.bytes} bytes.`, () => bundlePackage(o))
  const counted = `${entry.addons.length} ${entry.addons.length === 1 ? 'addon' : 'addons'}`
  return answered(exec, 'bundled', [`Bundled: ${o.folder} into ${join(o.out, entry.file)}.`, `Content: ${entry.content}.`, `Addons: ${counted}.`].join('\n'))
}
