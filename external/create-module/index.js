// create-module: package/create-module, a module set up in a package
// (README.md beside it): its structure in the package's
// modules/<org>/<module>/, its package.json, README.md, index.js, test/
// (its page) and LICENSE, a copy of the package's; the package's
// package.json naming it in modules, and in principal with --principal,
// a name added after those there. Idempotent: each part there kept and
// said, only what is missing added, a second run adding nothing. A dry
// run: what it would add, said, nothing written.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { answered } from '../compare/index.js'

const USAGE = 'usage: create-module <package folder> <org>/<module> [--principal]'
const NAME = /^[a-z0-9-]+\/[a-z0-9-]+$/
const isFile = p => existsSync(p) && statSync(p).isFile()
const json = v => JSON.stringify(v, null, 2) + '\n'
const put = (f, text) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text) }

// The boundary, checked once: the package folder a package, its
// package.json and the LICENSE the module's is a copy of; the module's
// name <org>/<module>. -> its package.json.
function boundary (folder, name) {
  if (typeof folder !== 'string' || typeof name !== 'string') throw new Error(USAGE)
  if (!isFile(join(folder, 'package.json')) || !isFile(join(folder, 'LICENSE'))) throw new Error(`Refused: ${folder}, not a package with its LICENSE.`)
  if (!NAME.test(name)) throw new Error(`Refused: ${name}, not <org>/<module>.`)
  return JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'))
}

// The module's seed files, by the builder's module rules: its package.json
// (its state planned, its licence the package's), its page, its index.js,
// its tests' page and its LICENSE, the package's.
function seeds (folder, pj, name) {
  const mod = name.split('/')[1]
  // Its tests' one-liner, its page's and its menu line's: no menus are
  // generated under modules/, so the seed page carries its own.
  const tests = `The tests of ${mod}, a folder each.`
  return {
    'package.json': json({
      name: mod,
      version: '0.1.0',
      description: `Module: ${mod}.`,
      type: 'module',
      main: 'index.js',
      scripts: { test: 'brittle-bare test/*/*.test.js' },
      license: pj.license,
      devDependencies: { brittle: 'latest' },
      status: 'planned',
      pending: []
    }),
    'README.md': `# ${mod}\n\nThe module ${name}.\n\n## Links\n\n- [test](test/): ${tests}\n`,
    'index.js': `// ${mod}: its methods, exported (README.md beside it).\nexport {}\n`,
    'test/': `# test/\n\n${tests}\n`,
    LICENSE: readFileSync(join(folder, 'LICENSE'))
  }
}

// Each part, { label, there, add }: the module's files, then the package's
// names. A name's add changes pj, written once after.
function partsOf (folder, pj, name, principal) {
  const at = `modules/${name}`
  const files = Object.entries(seeds(folder, pj, name)).map(([p, text]) => ({
    label: `${at}/${p}`,
    there: existsSync(join(folder, at, p)),
    add: () => put(join(folder, at, p.endsWith('/') ? `${p}README.md` : p), text)
  }))
  const names = ['modules', ...(principal ? ['principal'] : [])].map(key => ({
    label: `package.json's ${key} naming ${name}`,
    there: (pj[key] || []).includes(name),
    add: () => { pj[key] = [...(pj[key] || []), name] }
  }))
  return { files, names }
}

export async function createModule (exec, { args, flags }) {
  const [folder, name] = args
  const dry = flags['dry-run'] === true
  const pj = await exec.step('read', `Read ${folder}.`, () => boundary(folder, name))
  const { files, names } = partsOf(folder, pj, name, flags.principal === true)
  const all = [...files, ...names]
  const missing = all.filter(p => !p.there)
  const lines = all.map(p => `${p.there ? 'Kept' : dry ? 'To add' : 'Added'}: ${p.label}`)
  const counted = `${missing.length} of ${all.length}`
  if (!missing.length) return answered(exec, 'same', [`Same: ${name} set up in ${folder}, all ${all.length} there, nothing added.`, ...lines].join('\n'))
  if (dry) return answered(exec, 'dryRun', [`Dry run: ${name} in ${folder}, ${counted} to add, nothing written.`, ...lines].join('\n'))
  await exec.step('write', `Added ${counted}.`, () => {
    for (const p of missing) p.add()
    if (names.some(p => !p.there)) writeFileSync(join(folder, 'package.json'), json(pj))
  })
  return answered(exec, 'added', [`Set up: ${name} in ${folder}, ${counted} added.`, ...lines].join('\n'))
}
