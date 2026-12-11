// The generic layer (lib/generic.js): its list, and a package's folder
// diffed against the builder package's over it, on stand-ins in a stand-in
// root (stand-in.js): a builder package, and packages cloned from it.
// Removed after.
import test, { hook } from 'brittle'
import { rmSync, readFileSync } from 'bare-fs'
import { join } from 'bare-path'
import { LAYER, GENERIC, MODULES, onGeneric, genericOf, ownOf, disjoint, writeDispatcher } from '../index.js'
import { standIn, put } from './stand-in.js'

const { root } = standIn('generic-')

// The builder package's generic layer, as files: its licence, the test
// pages, runner and sets, a generic test, the reports' page, a file a
// module.
const LAYERED = {
  LICENSE: 'MIT License\n',
  'test/README.md': '# test/\n\nThe generic tests in `generic/`, its own in `specific/`.\n',
  'test/run.js': '// the runner\n',
  'test/validate.json': { description: 'On its own.', tests: ['info', 'code', 'mrepo', 'package'] },
  'test/validate-in-situ.json': { description: 'Deployed.', tests: ['info-in-situ', 'mrepo-in-situ'] },
  'test/full.json': { description: 'Every test.', tests: ['info', 'code', 'mrepo', 'package', 'modules'] },
  'test/generic/info/README.md': '# test/generic/info/\n\nThe info test, its own pages.\n',
  'test/generic/info/run.js': '// runs the info test\n',
  'test-reports/README.md': '# test-reports/\n',
  ...Object.fromEntries(MODULES.map(m => [`modules/${m}/package.json`, { name: m.split('/')[1] }]))
}

// A package with the generic layer and a specific layer of its own: the
// builder package (its own tests pre-release and handlers), or a clone.
function pkg (name, own) {
  const dir = join(root, name)
  for (const [p, v] of Object.entries(LAYERED)) put(dir, p, v)
  put(dir, 'package.json', { name, type: 'module', modules: MODULES })
  put(dir, 'README.md', `# ${name}\n`)
  put(dir, 'main.js', '// generated\n')
  for (const t of own) put(dir, `test/specific/${t}/run.js`, `// ${t}\n`)
  return dir
}
const builder = pkg('base-package-builder', ['pre-release', 'handlers'])

test('the generic layer\'s list: its paths, the generic tests, the modules; on it or not', (t) => {
  t.alike(LAYER, ['LICENSE', 'test/README.md', 'test/run.js', 'test/validate.json', 'test/validate-in-situ.json', 'test/full.json', 'test/generic/', 'test-reports/README.md', ...MODULES.map(m => `modules/${m}/`)], 'its paths: the licence, the test pages, runner and sets, the generic tests, the reports\' page, the carried modules')
  t.alike(MODULES, ['pear-full-square/base-package-builder', 'pear-full-square/base-engineering-platform', 'pear-full-square/mrepo-base-info', 'pear-full-square/pkgm-base-check'], 'the carried modules')
  t.alike(GENERIC, ['info', 'code', 'mrepo', 'package', 'modules', 'info-in-situ', 'mrepo-in-situ'], 'the generic tests')
  t.ok(onGeneric('test/generic/info/run.js') && onGeneric('modules/pear-full-square/pkgm-base-check/index.js') && onGeneric('LICENSE'), 'a path of it, and below a folder of it: the generic layer\'s')
  t.absent(onGeneric('test/specific/own/run.js') || onGeneric('README.md') || onGeneric('package.json') || onGeneric('main.js') || onGeneric('modules/pear-full-square/other/index.js'), 'the specific layer, the generated, another module: not the generic layer\'s')
  const runners = ['one', 'two'].map(n => {
    const dir = join(root, `runner-${n}`)
    put(dir, 'package.json', { name: n, type: 'module', modules: [] })
    put(dir, n === 'one' ? 'run.js' : 'deploy.js', '')
    writeDispatcher(dir)
    return readFileSync(join(dir, 'test', 'run.js'), 'utf8')
  })
  t.is(runners[0], runners[1], 'test/run.js: written by the dispatcher, the same in every package')
})

test('genericOf and ownOf: a folder\'s generic files; its own tests and its name, the generic modules\' names aside', (t) => {
  const dir = pkg('reading', ['own'])
  put(dir, 'test/mixed-own/run.js', '')
  t.alike(genericOf(dir), genericOf(builder), 'its generic files: the builder package\'s paths')
  t.alike(genericOf(builder).filter(p => !p.startsWith('modules/')), Object.keys(LAYERED).filter(p => !p.startsWith('modules/')), 'the builder package\'s: every path of the layer, in its order')
  t.alike(ownOf(dir), ['mixed-own', 'own', 'reading'], 'its own: test/specific/\'s, a mixed one, its name')
  t.alike(ownOf(builder), ['handlers', 'pre-release'], 'the builder package: named as its module, its name aside')
})

test('disjoint: a package cloned from the builder package, its specific layer its own: none', (t) => {
  t.alike(disjoint(pkg('apart', ['own']), builder), [])
  t.alike(disjoint(builder, builder), [], 'the builder package against itself: none')
})

test('disjoint: a package overlapping: a generic path changed or gone, a module gone, its own on a generic path, a generic file naming its own; each said', (t) => {
  const dir = pkg('overlapping', ['own'])
  put(dir, 'LICENSE', 'another licence\n')
  rmSync(join(dir, 'test', 'README.md'))
  put(dir, 'test/full.json', { description: 'Every test.', tests: ['info', 'code', 'mrepo', 'package', 'modules'], see: 'test/specific/own/' })
  put(dir, 'test/generic/mine/run.js', '// its own, among the generic tests\n')
  rmSync(join(dir, 'modules', 'pear-full-square', 'mrepo-base-info'), { recursive: true })
  put(dir, 'modules/pear-full-square/pkgm-base-check/package.json', { name: 'pkgm-base-check', changed: true })
  t.alike(disjoint(dir, builder), [
    'modules/pear-full-square/mrepo-base-info/: not there, a generic module',
    'LICENSE: not the builder\'s, a generic path changed',
    'test/README.md: not there, a generic path',
    'test/full.json: not the builder\'s, a generic path changed',
    'modules/pear-full-square/pkgm-base-check/package.json: not the builder\'s, a generic path changed',
    'test/generic/mine/run.js: the package\'s own on a generic path',
    'test/full.json: a generic file naming the package\'s own own'
  ])
})

test('disjoint: a name in a path form only, never a word of the text', (t) => {
  let n = 0
  const named = text => {
    const dir = pkg(`named-${n++}`, ['own'])
    put(dir, 'test/generic/info/README.md', text)
    return disjoint(dir, builder).filter(p => p.includes('naming'))
  }
  t.alike(named('# x\n\nIts own pages, on its own.\n'), [], 'a word: not named')
  t.alike(named('# x\n\nThe ownership of owner/owned.\n'), [], 'a longer word beside a slash: not named')
  t.alike(named('# x\n\nSee `specific/own/`.\n'), ['test/generic/info/README.md: a generic file naming the package\'s own own'], 'a folder: named')
  t.alike(named('# x\n\nSee [it](own/).\n'), ['test/generic/info/README.md: a generic file naming the package\'s own own'], 'a link: named')
  const dir = pkg('base-example', ['own'])
  put(dir, 'test/generic/info/README.md', '# x\n\nFrom haiccing/base-example, the base example.\n')
  t.alike(disjoint(dir, builder).filter(p => p.includes('naming')), ['test/generic/info/README.md: a generic file naming the package\'s own base-example'], 'its name, <org>/<name>: named')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
