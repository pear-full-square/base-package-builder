// A package's modules assembled into its folder (haiccing/base-docs-package,
// "What a package is": modules/ once, at the package's top): from the
// modules its package.json names (`modules`), what they run on, all the way
// down (lib/closure.js), from a root (its package.json's workspaces, its
// node_modules, its assemble options):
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
// What was there is replaced. Its dispatcher written last (lib/dispatcher.js);
// its handler mapping checked first, against the modules it will carry
// from the root: a malformed entry refused, nothing written.
//   bare package-assemble.js <package folder> [--root=<folder>]
//     --root   the root the modules and the third-party code are taken
//              from, and the platforms (lib/layers.js, platformsOf); the
//              current folder by default
// One line of JSON: { modules, thirdParty, unresolved }. assemble({ args, print,
// printError }), the program, is exported: its exit code its answer (0
// assembled, 2 no package folder given, or its handler mapping refused: a
// line on stderr naming each entry and what is wrong).
import process from 'bare-process'
import { readFileSync, writeFileSync, existsSync, mkdirSync, symlinkSync, chmodSync, rmSync, readdirSync, statSync } from 'bare-fs'
import { join, dirname, resolve, relative } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { closure, KINDS } from './lib/closure.js'
import { modulesOf, skipModule, skipThirdParty, platformsOf } from './lib/layers.js'
import { copy } from './lib/copy.js'
import { writeDispatcher, checkMapping, refusedLine } from './lib/dispatcher.js'

const readJson = f => JSON.parse(readFileSync(f, 'utf8'))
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
  // The root's modules, by the name they are imported by: its workspaces.
  const modules = modulesOf(dev)
  // The platforms it is built for: the root's assemble.platforms, given by
  // the task layer, the package's own not read (lib/layers.js, platformsOf).
  const platforms = platformsOf(dev)
  // brittle (the package's tests run on it) and the root's aliases for
  // Node's built-ins (third-party code imports them by those names: carried
  // only when it does, below).
  const root = readJson(join(dev, 'package.json'))
  const aliases = Object.entries(root.dependencies || {}).filter(([, v]) => String(v).startsWith('npm:')).map(([k]) => k)
  const imported = thirdParty => {
    const found = new Set()
    for (const t of thirdParty) for (const f of jsFiles(join(dev, 'node_modules', t))) for (const [, , spec] of readFileSync(f, 'utf8').matchAll(SPEC)) if (aliases.includes(spec.split('/')[0])) found.add(spec.split('/')[0])
    return [...found]
  }
  // The assembly's options: the root's default (package.json, assemble),
  // the package's own replacing it (try and see: its validate proves it).
  // omit: third-party code not carried.
  const options = { ...(root.assemble || {}), ...(readJson(join(pkg, 'package.json')).assemble || {}) }
  const omit = options.omit || []
  let also = ['brittle']
  let set = closure({ modules, third: join(dev, 'node_modules'), start, also, omit })
  for (;;) {
    const more = imported(set.thirdParty).filter(a => !also.includes(a))
    if (!more.length) break
    also = [...also, ...more]
    set = closure({ modules, third: join(dev, 'node_modules'), start, also, omit })
  }

  const out = join(pkg, 'modules')
  const byPath = new Map([...modules.values()].map(m => [m.path, m]))
  // Its mapping checked before anything is written: a handler's module one
  // it will carry, read from the root.
  const { problems } = checkMapping(pkg, p => set.modules.includes(p) ? byPath.get(p).dir : null)
  if (problems.length) { printError(refusedLine(problems)); return 2 }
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
  // Its README: its one-liner, a link to each module by its name (READMEs
  // cascade: haiccing/base-docs-package, "READMEs"), then its points.
  const item = p => existsSync(join(out, p, 'README.md')) ? `- [${p.split('/').pop()}](${p}/)` : null
  const listed = xs => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs.join('')
  writeFileSync(join(out, 'README.md'), [
    '# modules/',
    '',
    'The package\'s code: its modules and the third-party code they use.',
    '',
    '## Links',
    '',
    ...[...set.modules].sort().map(item).filter(Boolean),
    '',
    '## Modules',
    '',
    '- **Assembled**: from the modules `package.json` names, all the way down, never edited by hand.',
    '- **Their tests**: each module carries its own, run by the package\'s modules test.',
    `- **Third-party code**: \`node_modules/\`, ${record.length} modules for ${listed(platforms)}, each recorded in \`third-party.json\`.`,
    '- **Found by name**: the modules find each other through links in `node_modules/`.',
    ''
  ].join('\n'))
  // Its dispatcher and test runner, from what it now has (lib/dispatcher.js).
  writeDispatcher(pkg)
  print(JSON.stringify({ modules: set.modules, thirdParty: set.thirdParty.length, unresolved: set.missing.map(m => `${m.from}: ${m.name}`) }))
  return 0
}

// Started as the program (not imported).
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  // console: the program's output: its line on standard output, the usage on standard error
  process.exitCode = assemble({ args: process.argv.slice(2), print: line => console.log(line), printError: line => console.error(line) })
}
