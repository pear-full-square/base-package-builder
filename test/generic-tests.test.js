// A package brought to its template (generic-tests.js), on a stand-in root
// (stand-in.js) and a stand-in template repository: made with git init
// (a test identity), its clone in a clones folder given with --packages=,
// its origin a local path, so the clone is brought up to its main without
// the network. Removed after.
import test, { hook } from 'brittle'
import { readFileSync, existsSync, rmSync, mkdirSync } from 'bare-fs'
import { join } from 'bare-path'
import { genericTests } from '../index.js'
import { standIn, put, git } from './stand-in.js'

const GENERIC = ['info', 'code', 'mrepo', 'package', 'modules', 'info-in-situ', 'mrepo-in-situ']
const { root } = standIn('generic-tests-')
const origin = join(root, 'origin')
const clones = join(root, 'clones')
const clone = join(clones, 'haiccing', 'base-docs-package')

// The template: each generic test's folder, its reports' README; committed
// on main, cloned.
mkdirSync(origin)
git(origin, 'init', '-q')
for (const t of GENERIC) put(origin, `test/${t}/run.js`, `// ${t}\n`)
put(origin, 'test-reports/README.md', '# test-reports/\n')
git(origin, 'add', '-A')
git(origin, 'commit', '-q', '-m', 'the template')
mkdirSync(join(clones, 'haiccing'), { recursive: true })
git(clones, 'clone', '-q', origin, clone)

// The packages here: haiccing/a (its own test, a pin of an older template),
// splectral/s, nope/x (no organisation), the template's own folder.
put(root, 'haiccing/a/package.json', { name: 'a', modules: [], template: { repository: 'haiccing/base-docs-package', commit: 'old' }, scripts: { test: 'bare test/run.js' }, status: 'active' })
put(root, 'haiccing/a/test/own/run.js', '// its own\n')
put(root, 'haiccing/a/test/code/stale.js', '// gone when written over\n')
put(root, 'splectral/s/package.json', { name: 's', status: 'active' })
put(root, 'nope/x/package.json', { name: 'x' })
put(root, 'haiccing/base-docs-package/package.json', { name: 'base-docs-package' })

const run = (...args) => {
  const out = []
  const err = []
  const code = genericTests({ args: [...args, `--root=${root}`, `--packages=${clones}`], print: l => out.push(l), printError: l => err.push(l) })
  return { code, out, err }
}

test('a package brought to its template: the generic tests written over, the reports README, the pin before scripts', (t) => {
  const r = run('haiccing/a', 'splectral/s')
  const head = git(clone, 'rev-parse', 'HEAD')
  t.is(r.code, 0, 'exit 0')
  t.alike(r.out.map(l => JSON.parse(l)), [
    { package: 'haiccing/a', template: 'haiccing/base-docs-package', commit: head },
    { package: 'splectral/s', template: 'haiccing/base-docs-package', commit: head }
  ], 'a line of JSON a package: its template, the commit it is pinned to')
  t.ok(GENERIC.every(g => readFileSync(join(root, 'haiccing/a/test', g, 'run.js'), 'utf8') === `// ${g}\n`), 'every generic test\'s folder, the template\'s')
  t.absent(existsSync(join(root, 'haiccing/a/test/code/stale.js')), 'a generic folder written over, not merged')
  t.ok(existsSync(join(root, 'haiccing/a/test/own/run.js')), 'its own test not touched')
  t.is(readFileSync(join(root, 'haiccing/a/test-reports/README.md'), 'utf8'), '# test-reports/\n', 'test-reports/README.md, the template\'s')
  const pj = JSON.parse(readFileSync(join(root, 'haiccing/a/package.json'), 'utf8'))
  t.alike(Object.keys(pj), ['name', 'modules', 'template', 'scripts', 'status'], 'the pin in its place, before scripts')
  t.alike(pj.template, { repository: 'haiccing/base-docs-package', commit: head }, 'the pin: the template and its commit')
  t.alike(Object.keys(JSON.parse(readFileSync(join(root, 'splectral/s/package.json'), 'utf8'))), ['name', 'status', 'template'], 'no scripts: the pin last')
})

test('the template brought up to its main: the pin moved', (t) => {
  put(origin, 'test/info/run.js', '// info, changed\n')
  git(origin, 'commit', '-q', '-am', 'info changed')
  const r = run('haiccing/a')
  t.is(r.code, 0, 'exit 0')
  t.is(JSON.parse(r.out[0]).commit, git(origin, 'rev-parse', 'HEAD'), 'the origin\'s main')
  t.is(readFileSync(join(root, 'haiccing/a/test/info/run.js'), 'utf8'), '// info, changed\n', 'its generic tests the new ones')
})

test('refused, exit 2, said on standard error: not fully qualified, no package, no organisation, the template itself, its clone changed', (t) => {
  const cases = [
    [['a'], 'a: not fully qualified (<org>/<package>)'],
    [['haiccing/a/b'], 'haiccing/a/b: not <org>/<package>'],
    [['haiccing/a/'], 'haiccing/a/: not <org>/<package>'],
    [['haiccing/nope'], 'haiccing/nope: no package here'],
    [['nope/x'], 'nope/x: not an organisation of base-engineering-platform (lib/orgs.js)'],
    [['haiccing/base-docs-package'], 'haiccing/base-docs-package: the template itself']
  ]
  for (const [args, line] of cases) {
    const r = run(...args)
    t.is(r.code, 2, `${args.join(' ')}: exit 2`)
    t.alike(r.err, [line], `${args.join(' ')}: said`)
  }
  const before = run('splectral/s', 'nope/x')
  t.is(before.code, 2, 'a refusal after another package: exit 2')
  t.alike(before.out.map(l => JSON.parse(l).package), ['splectral/s'], 'the one before it brought')
  put(clone, 'test/info/run.js', '// changed in the clone\n')
  const r = run('haiccing/a')
  t.is(r.code, 2, 'its clone changed: exit 2')
  t.alike(r.err, [`the template's clone has changes of its own: ${clone}`], 'said')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
