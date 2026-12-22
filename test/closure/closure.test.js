// lib/closure.js: the closure on the modules found in a modules/ folder
// (lib/layers.js, modulesIn): a package's modules in miniature, in a stand-in root
// (stand-in.js). And every package's closure, its modules none: brittle,
// carried for its tests, bringing what the fixed main.js imports, read from
// the carrying package's dispatcher/ (stand-in.js). Removed after.
import test, { hook } from 'brittle'
import { rmSync, readdirSync, readFileSync } from 'bare-fs'
import { join } from 'bare-path'
import { closure } from '../../lib/closure.js'
import { modulesIn } from '../../lib/layers.js'
import { standIn, put, nodeModules, dispatcherFolder } from '../stand-in.js'

// A package's modules/ in miniature: two modules (one using the other by
// name, one by a relative path), a third one nothing uses, third-party code
// with a dependency of its own, and one nothing uses; a module that imports
// a name that is nowhere.
const { root } = standIn('closure-')
const m = join(root, 'modules')
put(m, 'org/amod/package.json', { name: 'amod', type: 'module', exports: './index.js' })
put(m, 'org/amod/index.js', "import { b } from 'bmod'\nimport { x } from 'dep-x'\nexport const a = () => b() + x\n")
put(m, 'org/bmod/package.json', { name: 'bmod', type: 'module', exports: './index.js' })
put(m, 'org/bmod/index.js', "import { c } from '../cmod/index.js'\nexport const b = () => c\n")
put(m, 'org/cmod/package.json', { name: 'cmod', type: 'module', exports: './index.js' })
put(m, 'org/cmod/index.js', 'export const c = 1\n')
put(m, 'org/unused/package.json', { name: 'unused', type: 'module', exports: './index.js' })
put(m, 'org/unused/index.js', "import 'dep-z'\nexport const u = 0\n")
put(m, 'org/lost/package.json', { name: 'lost', type: 'module', exports: './index.js' })
put(m, 'org/lost/index.js', "import 'nowhere'\n")
put(m, 'node_modules/dep-x/package.json', { name: 'dep-x', version: '1.0.0', type: 'module', exports: './index.js', dependencies: { 'dep-y': '1' } })
put(m, 'node_modules/dep-x/index.js', "import { y } from 'dep-y'\nexport const x = y\n")
put(m, 'node_modules/dep-y/package.json', { name: 'dep-y', version: '2.0.0', type: 'module', exports: './index.js' })
put(m, 'node_modules/dep-y/index.js', 'export const y = 41\n')
put(m, 'node_modules/dep-z/package.json', { name: 'dep-z', version: '3.0.0' })
const third = join(m, 'node_modules')

test('closure: { modules, thirdParty, missing }: modules by name and by relative path, third-party all the way down; nothing else', (t) => {
  const r = closure({ modules: modulesIn(m), third, start: ['org/amod'] })
  t.alike(Object.keys(r), ['modules', 'thirdParty', 'missing'])
  t.alike(r.modules, ['org/amod', 'org/bmod', 'org/cmod'])
  t.alike(r.thirdParty, ['dep-x', 'dep-y'])
  t.alike(r.missing, [])
})

test('closure: also carried, omitted left out with what only it brings, a name nowhere reported', (t) => {
  const r = closure({ modules: modulesIn(m), third, start: ['org/amod', 'org/lost', 'org/none'], also: ['dep-z', 'not-there'], omit: ['dep-x'] })
  t.alike(r.modules, ['org/amod', 'org/bmod', 'org/cmod', 'org/lost'])
  t.alike(r.thirdParty, ['dep-z'], 'also: dep-z; omitted: dep-x, and dep-y with it')
  t.alike(r.missing, [{ from: '(also)', name: 'not-there' }, { from: 'org/lost', name: 'nowhere' }, { from: '(start)', name: 'org/none' }], 'missing: an also not there, an import nowhere, a start not a module; the omitted not')
})

test('every package\'s closure, no module named: brittle also carried, and with it every third-party module the dispatcher imports', (t) => {
  const dir = dispatcherFolder()
  const imported = new Set(readdirSync(dir).filter(n => n.endsWith('.js')).flatMap(n => [...readFileSync(join(dir, n), 'utf8').matchAll(/\.\/modules\/node_modules\/([^/'"]+)\//g)].map(m => m[1])))
  t.ok(['bare-os', 'bare-url', 'bare-path', 'bare-subprocess', 'bare-fs', 'bare-bundle'].every(n => imported.has(n)), 'the dispatcher\'s imports, read from its code')
  const r = closure({ modules: new Map(), third: nodeModules(), start: [], also: ['brittle'] })
  t.alike([...imported].filter(n => !r.thirdParty.includes(n)), [], 'each in the closure')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
