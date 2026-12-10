// external/validate, bundle/validate: a stand-in root written here, its
// package.json (two of ours, an omitted module), a module of ours with what
// is not its repository's (its git store, node_modules, a record, a log), a
// link and a .bare, its node_modules (a third-party module with licence
// files and one nested); and bundles written here (bare-bundle) against
// it, through the handler with a stand-in exec (stand-in.js). Removed after.
import test, { hook } from 'brittle'
import { writeFileSync, rmSync, symlinkSync } from 'bare-fs'
import { join } from 'bare-path'
import Bundle from 'bare-bundle'
import { validate } from '../index.js'
import { standIn, put, standInExec } from './stand-in.js'

// The stand-in root's node_modules is replaced by one of its own here.
const { root } = standIn('validate-')
rmSync(join(root, 'node_modules'))
put(root, 'package.json', { workspaces: ['pear-full-square/m', 'pear-full-square/n'], assemble: { omit: ['omitted-root'] } })
const m = {
  'package.json': '{ "name": "m" }\n',
  'index.js': 'export default 1\n',
  'README.md': '# m\n',
  LICENSE: 'MIT\n'
}
for (const [f, v] of Object.entries(m)) put(root, `pear-full-square/m/${f}`, v)
for (const f of ['.git/HEAD', 'node_modules/x/index.js', 'record/r.json', 'log', 'prebuilds/linux-x64/m.bare']) put(root, `pear-full-square/m/${f}`, 'not in a bundle\n')
symlinkSync('index.js', join(root, 'pear-full-square', 'm', 'link'))
put(root, 'pear-full-square/n/package.json', '{ "name": "n" }\n')
const third = {
  'third/package.json': '{ "name": "third" }\n',
  'third/index.js': 'module.exports = 3\n',
  'third/LICENSE': 'third: MIT\n',
  'third/NOTICE.md': 'third: a notice\n',
  'third/node_modules/nested/index.js': 'module.exports = 4\n',
  'third/node_modules/nested/LICENCE': 'nested: its own\n'
}
for (const [f, v] of Object.entries(third)) put(root, `node_modules/${f}`, v)
put(root, 'node_modules/third/README.md', '# third: not reached\n')

// A bundle file: its files ({ path: text }).
function bundle (name, files) {
  const b = new Bundle()
  for (const [k, v] of Object.entries(files)) b.write(k, Buffer.from(v))
  writeFileSync(join(root, name), b.toBuffer())
  return join(root, name)
}
const valid = {
  '/package.json': JSON.stringify({ name: 'stand-in' }),
  '/main.js': 'main',
  ...Object.fromEntries(Object.entries(m).map(([f, v]) => [`/modules/pear-full-square/m/${f}`, v])),
  ...Object.fromEntries(Object.entries(third).map(([f, v]) => [`/modules/node_modules/${f}`, v])),
  '/modules/node_modules/omitted-root/index.js': 'a stub'
}
const form = (args, flags = { root }) => ({ protocol: 'bundle', action: 'validate', uri: ['.'], args, flags })

test('valid: our modules, the third-party files, the licence files, each counted; logged through exec', async (t) => {
  const file = bundle('valid.bundle', valid)
  const exec = standInExec()
  t.alike((await validate(exec, form([file]))).split('\n'), [
    `Valid: ${file} holds what it was built from in ${root}.`,
    'Our modules: 1, each file as in its folder there.',
    'Third-party files: 6, each as in its node_modules/.',
    'Licence files: 3, across 2 third-party modules, each in the bundle.'
  ], 'the outcome first, a fact a line')
  t.alike(exec.entries.map(e => [e.level, e.event]), [['verbose', 'read'], ['verbose', 'modules'], ['verbose', 'third-party'], ['info', 'valid']], 'its steps at verbose, its outcome at info')
  t.is(exec.entries[2].line, '6 third-party files, 3 licence files, 0 differences.', 'a step\'s line, from its result')
})

test('what is not the repository\'s, links and *.bare left out; an omitted module\'s stub left out, the package\'s omit over the root\'s', async (t) => {
  const said = await validate(standInExec(), form([bundle('valid.bundle', valid)]))
  t.ok(said.startsWith('Valid: '), 'its git store, node_modules, record, log, link and .bare not missing; the root\'s omitted stub not compared')
  const own = { ...valid, '/package.json': JSON.stringify({ name: 'stand-in', assemble: { omit: ['omitted-package'] } }), '/modules/node_modules/omitted-package/index.js': 'a stub' }
  delete own['/modules/node_modules/omitted-root/index.js']
  t.ok((await validate(standInExec(), form([bundle('own.bundle', own)]))).startsWith('Valid: '), 'the package\'s own omit: its stub not compared')
  const both = { ...own, '/modules/node_modules/omitted-root/index.js': 'a stub' }
  await t.exception(() => validate(standInExec(), form([bundle('both.bundle', both)])), /\/modules\/node_modules\/omitted-root\/index.js: not in the root\./, 'the package\'s replacing the root\'s: the root\'s stub compared')
})

test('each difference named: missing, not in the root, changed, not one of the root\'s, a licence missing', async (t) => {
  const files = { ...valid }
  delete files['/modules/pear-full-square/m/README.md']
  delete files['/modules/node_modules/third/NOTICE.md']
  files['/modules/pear-full-square/m/extra.js'] = 'extra'
  files['/modules/pear-full-square/m/index.js'] = 'export default 2\n'
  files['/modules/pear-full-square/other/index.js'] = 'other'
  files['/modules/node_modules/third/index.js'] = 'module.exports = 5\n'
  files['/modules/node_modules/fourth/index.js'] = 'fourth'
  const file = bundle('invalid.bundle', files)
  const exec = standInExec()
  let thrown = null
  // catch: the difference thrown, read below
  try { await validate(exec, form([file])) } catch (err) { thrown = err }
  t.ok(thrown, 'thrown')
  t.alike(thrown?.message.split('\n'), [
    `Not valid: ${file} against ${root}, 7 differences.`,
    '/modules/pear-full-square/m/README.md: missing from the bundle.',
    '/modules/pear-full-square/m/extra.js: not in the root.',
    '/modules/pear-full-square/m/index.js: changed.',
    '/modules/pear-full-square/other/: not one of the root\'s modules.',
    '/modules/node_modules/fourth/index.js: not in the root.',
    '/modules/node_modules/third/index.js: changed.',
    '/modules/node_modules/third/NOTICE.md: a licence file missing from the bundle.'
  ], 'the outcome first, a difference a line')
  t.is(exec.entries.at(-1).line, '6 third-party files, 3 licence files, 3 differences.', 'its steps logged before it threw')
})

test('the bundle or the root not given: the usage thrown', async (t) => {
  const file = bundle('usage.bundle', valid)
  for (const [args, flags, what] of [[[], { root }, 'no bundle'], [[file], {}, 'no root'], [[file], { root: true }, 'a root without a folder']]) {
    await t.exception(() => validate(standInExec(), form(args, flags)), /usage: validate <bundle> --root=<folder>/, what)
  }
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
