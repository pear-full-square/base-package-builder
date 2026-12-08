// A package's modules assembled into its folder (haiccing/base-docs-package,
// "What a package is": modules/ once, at the package's top): from the
// modules its package.json names (`modules`), what they run on, all the way
// down (base-engineering-platform's closure), from a root (its
// package.json's workspaces, its node_modules, its lockfile):
//   <package>/modules/<org>/<module>/   ours, copied whole (committed)
//   <package>/modules/node_modules/     the third-party code, links to ours by
//                                       name (not committed: node_modules
//                                       is ignored; written with the package)
//   <package>/modules/third-party.json  the record: each, its version,
//                                       licence, integrity, where from
// What was there is replaced. Its dispatcher written last (lib/dispatcher.js).
//   bare package-assemble.js <package folder> [--root=<folder>]
//     --root   the root our modules and the third-party code are taken
//              from; the current folder by default
// One line of JSON: { ours, third, unresolved }. assemble({ args, print,
// printError }), the program, is exported: its exit code its answer (0
// assembled, 2 no package folder given).
import process from 'bare-process'
import { readFileSync, writeFileSync, existsSync, mkdirSync, symlinkSync, chmodSync, rmSync, readdirSync, statSync } from 'bare-fs'
import { join, dirname, resolve, relative } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { closure, PLATFORMS, oursOf, skipOurs } from 'base-engineering-platform'
import { copy } from './lib/copy.js'
import { writeDispatcher } from './lib/dispatcher.js'

const readJson = f => JSON.parse(readFileSync(f, 'utf8'))
// Third-party code as shipped: no tests, no .bin, the release's platforms'
// prebuilds only (base-engineering-platform's lib/platforms.js).
const skipThird = (r, base) => base === 'test' || base === '.bin' || (r.split('/').at(-2) === 'prebuilds' && !PLATFORMS.includes(base))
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

// The program: the arguments (<package folder> [--root=<folder>]), a line
// of standard output, a line of standard error. -> its exit code.
export function assemble ({ args, print, printError }) {
  const folder = args.find(a => !a.startsWith('--'))
  if (!folder) { printError('usage: package-assemble.js <package folder> [--root=<folder>]'); return 2 }
  const dev = resolve(args.filter(a => a.startsWith('--root=')).at(-1)?.slice('--root='.length) || '.')
  const pkg = resolve(folder)
  const start = readJson(join(pkg, 'package.json')).modules || []
  // Our modules, by the name they are imported by: the root's workspaces.
  const ours = oursOf(dev)
  // brittle (the package's tests run on it) and the root's aliases for
  // Node's built-ins (third-party code imports them by those names: carried
  // only when it does, below).
  const root = readJson(join(dev, 'package.json'))
  const aliases = Object.entries(root.dependencies || {}).filter(([, v]) => String(v).startsWith('npm:')).map(([k]) => k)
  const imported = third => {
    const found = new Set()
    for (const t of third) for (const f of jsFiles(join(dev, 'node_modules', t))) for (const [, , spec] of readFileSync(f, 'utf8').matchAll(SPEC)) if (aliases.includes(spec.split('/')[0])) found.add(spec.split('/')[0])
    return [...found]
  }
  // The assembly's options: the root's default (package.json, assemble),
  // the package's own replacing it (try and see: its validate proves it).
  // omit: third-party code not carried.
  const options = { ...(root.assemble || {}), ...(readJson(join(pkg, 'package.json')).assemble || {}) }
  const omit = options.omit || []
  let also = ['brittle']
  let set = closure({ ours, third: join(dev, 'node_modules'), start, also, omit })
  for (;;) {
    const more = imported(set.third).filter(a => !also.includes(a))
    if (!more.length) break
    also = [...also, ...more]
    set = closure({ ours, third: join(dev, 'node_modules'), start, also, omit })
  }

  const out = join(pkg, 'modules')
  rmSync(out, { recursive: true, force: true })
  const byPath = new Map([...ours.values()].map(m => [m.path, m]))
  // A module's state (status, pending, signoff) is the work's, not its
  // build's: left out of the copy, which stays the module's code and pages.
  const STATE = ['status', 'pending', 'signoff']
  for (const p of set.ours) {
    copy(byPath.get(p).dir, join(out, p), { skip: skipOurs })
    const f = join(out, p, 'package.json')
    if (existsSync(f)) {
      const pj = JSON.parse(readFileSync(f, 'utf8'))
      if (STATE.some(k => k in pj)) { for (const k of STATE) delete pj[k]; writeFileSync(f, JSON.stringify(pj, null, 2) + '\n') }
    }
  }
  for (const t of set.third) copy(join(dev, 'node_modules', t), join(out, 'node_modules', t), { skip: skipThird })
  for (const [n, m] of ours) {
    if (!set.ours.includes(m.path)) continue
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
  for (const p of PLATFORMS) {
    const rt = join(out, 'node_modules', `bare-runtime-${p}`, 'bin', 'bare')
    if (existsSync(rt)) chmodSync(rt, 0o755)
  }
  const lock = existsSync(join(dev, 'package-lock.json')) ? readJson(join(dev, 'package-lock.json')) : { packages: {} }
  const record = set.third.map(t => {
    const e = lock.packages[`node_modules/${t}`] || {}
    const pj = readJson(join(dev, 'node_modules', t, 'package.json'))
    return { name: t, version: pj.version, license: pj.license || e.license || null, resolved: e.resolved || null, integrity: e.integrity || null }
  })
  writeFileSync(join(out, 'third-party.json'), JSON.stringify({ platforms: PLATFORMS, omitted: omit, modules: record }, null, 2) + '\n')
  // Its README: a menu, a link to each of ours (READMEs cascade:
  // haiccing/base-docs-package, "READMEs"), each by its name.
  const item = p => existsSync(join(out, p, 'README.md')) ? `- [${p.split('/').pop()}](${p}/)` : null
  writeFileSync(join(out, 'README.md'), [
    '# modules/',
    '',
    'The package\'s code: our modules and the third-party code they use.',
    '',
    'Assembled from the modules `package.json` names, all the way down; never',
    'edited by hand. Each of ours carries its own tests, run by the package\'s',
    `modules test, \`/test/modules\`. The third-party code: \`node_modules/\`, ${record.length}`,
    `modules for ${PLATFORMS.join(', ')}, each with its version, licence and source in`,
    '`third-party.json`. Our modules find each other by name through',
    '`node_modules/`, links.',
    '',
    '## Links',
    '',
    ...[...set.ours].sort().map(item).filter(Boolean),
    ''
  ].join('\n'))
  // Its dispatcher and test runner, from what it now has (lib/dispatcher.js).
  writeDispatcher(pkg)
  print(JSON.stringify({ ours: set.ours, third: set.third.length, unresolved: set.missing.map(m => `${m.from}: ${m.name}`) }))
  return 0
}

// Started as the program (not imported).
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  // console: the program's output: its line on standard output, the usage on standard error
  process.exitCode = assemble({ args: process.argv.slice(2), print: line => console.log(line), printError: line => console.error(line) })
}
