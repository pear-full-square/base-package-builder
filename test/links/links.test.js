// lib/links.js, every page's ## Links, on a stand-in package in a stand-in
// root (stand-in.js), assembled by package/assemble: a root page with no
// menu and a heading in a code block; a base folder's page, protocols/,
// with a menu of its own order, a page gone, one below a folder without a
// page gone, a page with no one-liner, a new page, a link passing over a
// page and a line not a menu's; lib/, a folder without a page, two pages
// below it; a page whose only folder has no page, its menu gone; mrepo/
// with a layer with no page; example/;
// a page with no folder below; two pages with CRLF line ends, one with its
// menu, one without; a hidden folder; a carried module whose own
// page has a menu. modules/README.md a line a module. A second run the
// same, byte for byte. Its mapping owned: its protocols/ pages alone, no
// action's record. Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { assemble } from '../../index.js'
import { walk } from '../../lib/walk.js'
import { standIn, put, platform, standInExec, withDispatcher } from '../stand-in.js'

const { root } = standIn('links-')
const m = join(root, 'pear-full-square', 'm')
const pkg = join(root, 'stand-in')
put(root, 'package.json', { workspaces: ['pear-full-square/m'], assemble: { platforms: [platform] } })
put(m, 'package.json', { name: 'm', type: 'module', main: 'index.js' })
put(m, 'index.js', 'export default 1\n')
const MODULE_PAGE = '# m\n\nThe module m.\n\n## Links\n\n- [hand](hand/)\n'
put(m, 'README.md', MODULE_PAGE)
put(m, 'hand/README.md', '# hand\n\nWritten by hand.\n')
put(pkg, 'package.json', { type: 'module', modules: ['pear-full-square/m'], owns: ['handlers/mapping/'] })
withDispatcher(pkg)
put(pkg, 'README.md', '# stand-in\n\nA stand-in package.\n\nIts summary.\n\n## Usage\n\n```markdown\n## Links\n\n- [nowhere](nowhere/)\n```\n')
put(pkg, 'protocols/README.md', '# protocols/\n\nThe protocols.\n\n## Links\n\n- [y](y/): stale\n- [gone](gone/)\n- [x](x/)\n- [deep](x/sub/)\n- [old](x/old/)\n- [lost](none/lost/)\n- not a link\n\n## Notes\n\n- a note\n')
put(pkg, 'protocols/x/README.md', '# x\n\nThe x context,\nover two lines.\n')
put(pkg, 'protocols/x/sub/README.md', '# sub\n\nBelow x.\n')
put(pkg, 'protocols/y/README.md', '# y\n\n## Section\n')
put(pkg, 'protocols/z/README.md', '# z\n\nThe z context.\n')
put(pkg, 'test-reports/README.md', '# test-reports/\n\nThe reports.\n\n## Links\n\n- [full](full/)\n')
put(pkg, 'test-reports/full/full.md', '# full\n')
put(pkg, 'mrepo/README.md', '# mrepo/\n\nThe mrepo.\n')
put(pkg, 'mrepo/main/README.md', '# main\n\nThe main layer.\n')
put(pkg, 'mrepo/packages/.layer.json', '{}\n')
put(pkg, 'example/README.md', '# example/\n\nThe examples.\n')
put(pkg, 'example/hello/README.md', '# hello\n\nHello.\n')
put(pkg, 'example/hello/test/README.md', '# test\n\nIts tests.\n')
const LEAF = '# a\n\nNothing below.\n'
put(pkg, 'lib/a/README.md', LEAF)
put(pkg, 'lib/deeper/b/README.md', '# b\n\nTwo folders down.\n')
const crlf = text => text.replace(/\n/g, '\r\n')
const BLOCK = '# crlf\n\nIts lines ended CRLF.\n\n```markdown\n## Links\n\n- [no](no/)\n```\n'
const REST = '\n## Usage\n\n- a point\n'
const WITH_MENU = crlf(`${BLOCK}\n## Links\n\n- [below](below/): Below.\n${REST}`)
put(pkg, 'crlf/new/README.md', crlf(BLOCK + REST))
put(pkg, 'crlf/new/below/README.md', crlf('# below\n\nBelow.\n'))
put(pkg, 'crlf/there/README.md', WITH_MENU)
put(pkg, 'crlf/there/below/README.md', crlf('# below\n\nBelow.\n'))
put(pkg, '.hidden/README.md', '# hidden\n\nNot a page of the package.\n')

const assembleIt = () => assemble(standInExec(), { protocol: 'package', action: 'assemble', uri: ['.'], args: [pkg], flags: { root } })
await assembleIt()
const read = f => readFileSync(join(pkg, f), 'utf8')
const dispatcherLine = '- [dispatcher](dispatcher/): The dispatcher\'s code: a package\'s `main.js`, the same in every package.'

test('a page with no menu: a line a nearest page below, a folder without a page passed over, in path order, the first section; a heading in a code block not one', (t) => {
  t.is(read('README.md'), [
    '# stand-in', '', 'A stand-in package.', '', 'Its summary.', '',
    '## Links', '',
    '- [new](crlf/new/): Its lines ended CRLF.',
    '- [there](crlf/there/): Its lines ended CRLF.',
    dispatcherLine,
    '- [example](example/): The examples.',
    '- [a](lib/a/): Nothing below.',
    '- [b](lib/deeper/b/): Two folders down.',
    '- [modules](modules/): The package\'s code: its modules and the third-party code they use.',
    '- [mrepo](mrepo/): The mrepo.',
    '- [protocols](protocols/): The protocols.',
    '- [test-reports](test-reports/): The reports.',
    '', '## Usage', '', '```markdown', '## Links', '', '- [nowhere](nowhere/)', '```', ''
  ].join('\n'), 'lib/\'s pages, lib/ having none; not .hidden/')
})

test('a derived package\'s base folder page, its own menu: its order kept, a new page after, a gone one dropped, a page with no one-liner its name, a link passing over a page kept after', (t) => {
  t.is(read('protocols/README.md'), [
    '# protocols/', '', 'The protocols.', '',
    '## Links', '',
    '- [y](y/)',
    '- [x](x/): The x context, over two lines.',
    '- [z](z/): The z context.',
    '- [deep](x/sub/)',
    '', '## Notes', '', '- a note', ''
  ].join('\n'))
})

test('no page below, no menu: its menu gone; a page with no folder below as it was', (t) => {
  t.is(read('test-reports/README.md'), '# test-reports/\n\nThe reports.\n', 'test-reports/: full/ has no page')
  t.is(read('lib/a/README.md'), LEAF, 'byte for byte')
})

test('the exceptions: mrepo/\'s layer with no page in it nor below it, no line; pages under modules/ as they are; modules/README.md a line a module', (t) => {
  t.ok(read('mrepo/README.md').endsWith('## Links\n\n- [main](main/): The main layer.\n'), 'mrepo/: main only')
  t.is(read('modules/pear-full-square/m/README.md'), MODULE_PAGE, 'the module\'s own page: byte for byte')
  const page = read('modules/README.md')
  t.ok(page.includes('## Links\n\n- [m](pear-full-square/m/): The module m.\n\n## Modules\n'), 'a line a module, its one-liner')
})

test('example/ alike', (t) => {
  t.ok(read('example/README.md').endsWith('## Links\n\n- [hello](hello/): Hello.\n'), 'example/')
  t.ok(read('example/hello/README.md').endsWith('## Links\n\n- [test](test/): Its tests.\n'), 'example/hello/')
})

test('a page with CRLF line ends: its menu written with them, before its first heading, not in its code block; one that holds its menu the same, byte for byte', (t) => {
  t.is(read('crlf/new/README.md'), WITH_MENU, 'written')
  t.is(read('crlf/there/README.md'), WITH_MENU, 'there: the same')
})

test('a second run: written the same, byte for byte', async (t) => {
  const pages = () => walk(pkg, { skip: r => r === 'modules/node_modules' }).filter(f => f.path.endsWith('README.md')).map(f => [f.path, readFileSync(join(pkg, f.path))])
  const first = pages()
  await assembleIt()
  const second = pages()
  t.alike(second.map(([p]) => p), first.map(([p]) => p), 'the same pages')
  for (const [i, [p, b]] of first.entries()) t.ok(second[i][1].equals(b), `${p}: the same`)
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
