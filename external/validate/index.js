// validate: bundle/validate, a bundle against what it was built from, a
// root's folders (README.md beside it); its release left to diff.
import { readFileSync, readdirSync, lstatSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import Bundle from 'bare-bundle'
import { walk } from '../../lib/walk.js'
import { modulesOf, skipModule } from '../../lib/layers.js'
import { isLicence, thirdPartyOf } from '../../package-bundle.js'
import { answered } from '../compare/index.js'

const readJson = f => JSON.parse(readFileSync(f, 'utf8'))
const same = (path, bytes) => existsSync(path) && Buffer.compare(readFileSync(path), bytes) === 0

// Each module in the bundle (/modules/<org>/<module>/) against its folder
// in the root, file by file: what is not the repository's left out
// (skipModule), links and *.bare too, as the bundle leaves them. -> {
// count, problems }, a problem a line.
function modules (b, root) {
  const inBundle = new Map()
  for (const k of Object.keys(b.files)) {
    const m = /^\/modules\/([^/]+)\/([^/]+)\/(.+)$/.exec(k)
    if (!m || m[1] === 'node_modules') continue
    const mod = `${m[1]}/${m[2]}`
    if (!inBundle.has(mod)) inBundle.set(mod, new Set())
    inBundle.get(mod).add(m[3])
  }
  const dirs = new Map([...modulesOf(root).values()].map(m => [m.path, m.dir]))
  const problems = []
  for (const [mod, have] of [...inBundle].sort(([x], [y]) => x < y ? -1 : 1)) {
    const at = f => `/modules/${mod}/${f}`
    const dir = dirs.get(mod)
    if (!dir) { problems.push(`/modules/${mod}/: not one of the root's modules.`); continue }
    const files = walk(dir, { skip: skipModule }).filter(f => f.link === undefined && !f.path.endsWith('.bare')).map(f => f.path)
    const there = new Set(files)
    for (const f of files) if (!have.has(f)) problems.push(`${at(f)}: missing from the bundle.`)
    for (const f of [...have].sort()) {
      if (!there.has(f)) problems.push(`${at(f)}: not in the root.`)
      else if (!same(join(dir, f), b.read(at(f)))) problems.push(`${at(f)}: changed.`)
    }
  }
  return { count: inBundle.size, problems }
}

// The third-party files the bundle holds against the root's node_modules/,
// an omitted module's stub left out (the package's assemble.omit over the
// root's); each module's licence files there (package-bundle.js's rule).
// -> { files, modules, licences, problems }.
function third (b, root) {
  const pj = b.exists('/package.json') ? JSON.parse(b.read('/package.json').toString()) : {}
  const { omit = [] } = { ...(readJson(join(root, 'package.json')).assemble || {}), ...(pj.assemble || {}) }
  const keys = Object.keys(b.files).filter(k => k.startsWith('/modules/node_modules/') && !omit.some(o => k.startsWith(`/modules/node_modules/${o}/`))).sort()
  const problems = []
  for (const k of keys) {
    const at = join(root, 'node_modules', k.slice('/modules/node_modules/'.length))
    if (!existsSync(at)) problems.push(`${k}: not in the root.`)
    else if (!same(at, b.read(k))) problems.push(`${k}: changed.`)
  }
  const modules = [...new Set(keys.map(thirdPartyOf).filter(Boolean))].sort()
  let licences = 0
  for (const m of modules) {
    const dir = join(root, 'node_modules', m)
    if (!existsSync(dir)) continue
    for (const n of readdirSync(dir).sort()) {
      if (!isLicence(n) || !lstatSync(join(dir, n)).isFile()) continue
      licences++
      if (!b.exists(`/modules/node_modules/${m}/${n}`)) problems.push(`/modules/node_modules/${m}/${n}: a licence file missing from the bundle.`)
    }
  }
  return { files: keys.length, modules: modules.length, licences, problems }
}

export async function validate (exec, { args, flags }) {
  const [file] = args
  const { root } = flags
  if (!file || typeof root !== 'string') throw new Error('usage: validate <bundle> --root=<folder>')
  const b = await exec.step('read', `Read ${file}.`, () => Bundle.from(readFileSync(file)))
  const o = await exec.step('modules', r => `${r.count} modules, ${r.problems.length} differences.`, () => modules(b, root))
  const t = await exec.step('third-party', r => `${r.files} third-party files, ${r.licences} licence files, ${r.problems.length} differences.`, () => third(b, root))
  const problems = [...o.problems, ...t.problems]
  if (problems.length) throw new Error([`Not valid: ${file} against ${root}, ${problems.length} ${problems.length === 1 ? 'difference' : 'differences'}.`, ...problems].join('\n'))
  return answered(exec, 'valid', [
    `Valid: ${file} holds what it was built from in ${root}.`,
    `Modules: ${o.count}, each file as in its folder there.`,
    `Third-party files: ${t.files}, each as in its node_modules/.`,
    `Licence files: ${t.licences}, across ${t.modules} third-party modules, each in the bundle.`
  ].join('\n'))
}
