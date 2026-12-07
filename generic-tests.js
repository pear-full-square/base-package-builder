// A package brought to the package template: an explicit step, a package
// at a time (haiccing/base-docs-package, "From the template"). The template
// is its organisation's (base-engineering-platform's lib/orgs.js, template:
// the input source); from the template's own repository, at the commit it
// is at:
//   - the generic tests' folders, into the package's test/ (written over);
//   - test-reports/README.md (the package's reports stay its own);
//   - the pin: package.json's template, that repository and commit.
// The package's own tests, its sets and its READMEs are not touched: its
// test/README.md links to each test's folder, its README to test-reports/,
// by hand. Then its pre-release: package-test.js.
//   bare generic-tests.js <org>/<package>... [--root=<folder>] [--packages=<folder>]
//     --root       the root the packages are in; the current folder by default
//     --packages   where the repositories' clones are kept,
//                  <org>/<repository>: PACKAGES in the environment, else the
//                  root's parent; a template's is cloned when not there
//                  (git clone --depth 1 https://github.com/<repository>), and
//                  brought up to its main (git pull --ff-only origin main,
//                  its failure ignored)
// One line of JSON a package: { package, template, commit }. Refused, on
// standard error, exit 2, at the first package that is: not fully
// qualified, no package there, no organisation, the template itself, the
// template's clone with changes of its own; those before it brought.
// genericTests({ args, print, printError }), the program, is exported: its
// exit code its answer (0 brought, 2 refused).
import process from 'bare-process'
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, copyFileSync } from 'bare-fs'
import { join, resolve, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import { orgOf } from 'base-engineering-platform'
import { copy } from './lib/copy.js'

// The generic tests' folders, the template's test/.
const GENERIC = ['info', 'code', 'mrepo', 'package', 'modules', 'info-in-situ', 'mrepo-in-situ']

// git in a folder: { status, out }.
const git = (dir, ...args) => {
  const r = spawnSync('git', ['-C', dir, ...args], { stdio: ['ignore', 'pipe', 'ignore'] })
  return { status: r.status, out: r.stdout?.toString().trim() ?? '' }
}

// The program: the arguments (<org>/<package>... [--root=<folder>]
// [--packages=<folder>]), a line of standard output, a line of standard
// error. -> its exit code.
export function genericTests ({ args, print, printError }) {
  const given = args.filter(a => !a.startsWith('--'))
  if (!given.length) { printError('usage: generic-tests.js <org>/<package>... [--root=<folder>] [--packages=<folder>]'); return 2 }
  const flag = n => args.filter(a => a.startsWith(`--${n}=`)).at(-1)?.slice(n.length + 3)
  const root = resolve(flag('root') || '.')
  const home = resolve(flag('packages') || process.env.PACKAGES || dirname(root))
  for (const p of given) {
    const parts = p.split('/')
    if (parts.length > 2 || p.startsWith('/') || p.endsWith('/')) { printError(`${p}: not <org>/<package>`); return 2 }
    if (parts.length < 2) { printError(`${p}: not fully qualified (<org>/<package>)`); return 2 }
    const dir = join(root, p)
    if (!existsSync(join(dir, 'package.json'))) { printError(`${p}: no package here`); return 2 }
    // the template: its organisation's
    const org = orgOf(parts[0])
    if (!org) { printError(`${p}: not an organisation of base-engineering-platform (lib/orgs.js)`); return 2 }
    const repo = org.template
    if (p === repo) { printError(`${p}: the template itself`); return 2 }
    const tpl = join(home, repo)
    if (!existsSync(join(tpl, '.git'))) {
      mkdirSync(dirname(tpl), { recursive: true })
      const c = spawnSync('git', ['clone', '-q', '--depth', '1', `https://github.com/${repo}`, tpl], { stdio: ['ignore', 'ignore', 'inherit'] })
      if (c.status !== 0) throw new Error(`could not clone the template: ${repo}`)
    }
    // brought up to its main; a failure ignored (no network, no origin)
    git(tpl, 'pull', '-q', '--ff-only', 'origin', 'main')
    if (git(tpl, 'status', '--porcelain').out) { printError(`the template's clone has changes of its own: ${tpl}`); return 2 }
    const commit = git(tpl, 'rev-parse', 'HEAD').out
    mkdirSync(join(dir, 'test'), { recursive: true })
    mkdirSync(join(dir, 'test-reports'), { recursive: true })
    for (const t of GENERIC) {
      rmSync(join(dir, 'test', t), { recursive: true, force: true })
      copy(join(tpl, 'test', t), join(dir, 'test', t))
    }
    copyFileSync(join(tpl, 'test-reports', 'README.md'), join(dir, 'test-reports', 'README.md'))
    // the pin: package.json's template, in its place (before scripts)
    const f = join(dir, 'package.json')
    const pj = JSON.parse(readFileSync(f, 'utf8'))
    const template = { repository: repo, commit }
    const out = {}
    for (const [k, v] of Object.entries(pj)) { if (k === 'template') continue; if (k === 'scripts') out.template = template; out[k] = v }
    if (!out.template) out.template = template
    writeFileSync(f, JSON.stringify(out, null, 2) + '\n')
    print(JSON.stringify({ package: p, template: repo, commit }))
  }
  return 0
}

// Started as the program (not imported).
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  // console: the program's output: a line a package on standard output; a refusal, the usage on standard error
  process.exitCode = genericTests({ args: process.argv.slice(2), print: line => console.log(line), printError: line => console.error(line) })
}
