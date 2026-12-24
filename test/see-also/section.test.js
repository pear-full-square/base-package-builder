// internal/see-also, a page's ## See also: read and written on texts;
// refreshed by an assembly, left by a base update and set aside by a base
// diff and a base push, on stand-ins in a stand-in root (stand-in.js).
// Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { assemble, baseUpdate, baseDiff, basePush } from '../../index.js'
import { filesOf } from '../../lib/generic.js'
import { readSeeAlso, withSeeAlso, withoutSeeAlso, refreshSeeAlso } from '../../internal/see-also/index.js'
import { standIn, put, platform, standInExec, withDispatcher, bundleOf } from '../stand-in.js'

const { root } = standIn('see-also-section-')
const read = (dir, p) => readFileSync(join(dir, p), 'utf8')
const written = (dir, files) => { for (const [p, v] of Object.entries(files)) put(dir, p, v); return dir }
const section = (...lines) => `\n## See also\n\n${lines.join('\n')}\n`

test('the section read and written: its links, a heading in a code block not one, more spaces in its heading read, a section not the last written last, the page without it as it was', (t) => {
  const PAGE = '# p\n\nA page.\n\n```markdown\n## See also\n\n- [no](no/)\n```\n\n## Usage\n\n- a point\n'
  const links = [{ name: 'a', to: '../a/', oneLiner: 'How a is done.' }, { name: 'b', to: 'b/', oneLiner: null }]
  t.alike(readSeeAlso(PAGE), [], 'a heading in a code block: none')
  const text = withSeeAlso(PAGE, links)
  t.is(text, PAGE + section('- [a](../a/): How a is done.', '- [b](b/)'), 'its last section, a line a link')
  t.alike(readSeeAlso(text), links, 'read as written')
  t.is(withSeeAlso(text, links), text, 'written again: the same')
  t.is(withoutSeeAlso(text), PAGE, 'without it: as it was')
  t.is(withSeeAlso(text, []), PAGE, 'with no link: the page without it')
  t.is(withSeeAlso(PAGE, []), PAGE, 'none, no link: as it is')
  t.alike(readSeeAlso(text.replace('\n## See also\n\n- [a]', '\n##   See also \n\n- [a]')), links, 'more spaces in its heading: read')
  const middle = '# p\n\nA page.\n\n## See also\n\n- [a](../a/): How a is done.\n\n## Usage\n\n- a point\n'
  t.is(withSeeAlso(middle, links.slice(0, 1)), `# p\n\nA page.\n\n## Usage\n\n- a point\n${section('- [a](../a/): How a is done.')}`, 'not the last: written last')
})

test('an assembly refreshes it: a link\'s name and one-liner written again, a link to a page gone dropped, none added; a second assembly the same, byte for byte', async (t) => {
  put(root, 'package.json', { workspaces: ['pear-full-square/m'], assemble: { platforms: [platform] } })
  const MODULE_PAGE = `# m\n\nThe module m.\n${section('- [x](x/): Its own, left.')}`
  written(join(root, 'pear-full-square', 'm'), { 'package.json': { name: 'm', type: 'module', main: 'index.js' }, 'index.js': 'export default 1\n', 'README.md': MODULE_PAGE })
  const dir = withDispatcher(written(join(root, 'assembled'), {
    'package.json': { type: 'module', modules: ['pear-full-square/m'] },
    'README.md': `# own\n\nA stand-in.\n${section('- [old](howto/own/pack/): Out of date.', '- [gone](howto/own/gone/): Gone.')}`,
    'howto/own/pack/README.md': `# pack\n\nA package packed.\n${section('- [gone](../gone/): Gone.')}`,
    'howto/own/app/README.md': '# app\n\nAn app made.\n'
  }))
  const assembled = () => assemble(standInExec(), { protocol: 'package', action: 'assemble', uri: ['.'], args: [dir], flags: { root } })
  await assembled()
  t.ok(read(dir, 'README.md').endsWith(section('- [pack](howto/own/pack/): A package packed.')), 'its name, its one-liner; the one gone dropped; app not added')
  t.ok(read(dir, 'README.md').includes('\n## Links\n\n- [dispatcher](dispatcher/)'), 'its menu before it')
  t.is(read(dir, 'howto/own/pack/README.md'), '# pack\n\nA package packed.\n', 'its last link gone: no section')
  t.is(read(dir, 'modules/pear-full-square/m/README.md'), MODULE_PAGE, 'a module\'s page: as it is')
  const pages = () => Object.entries(filesOf(dir)).filter(([p]) => p.endsWith('README.md')).map(([p, b]) => [p, b.toString()])
  const first = pages()
  await assembled()
  t.alike(pages(), first, 'a second assembly: the same')
  t.alike(refreshSeeAlso(dir), [], 'nothing left to refresh')
})

// Pages with a heading in a code block and text after it: none has the section
// but the last of them, after its block.
const BLOCKS = {
  tildes: '# p\n\nA page.\n\n~~~markdown\n## See also\n\n- [no](no/)\n~~~\n\nKept.\n',
  longer: '# p\n\nA page.\n\n````markdown\n```sh\nrun\n```\n\n## See also\n\n- [no](no/)\n````\n\nKept.\n',
  other: '# p\n\nA page.\n\n~~~\n```\n## See also\n\n- [no](no/)\n~~~\n\nKept.\n',
  oneline: `# p\n\nA page.\n\n\`\`\`bare main.js\`\`\`\n\nKept.\n${section('- [pack](../../howto/own/pack/): A package packed.')}`
}

test('a code block\'s section left: in a block of tildes, in a longer fence holding a shorter one, after a fence and its text on one line; through the functions and through two assemblies, byte for byte', async (t) => {
  for (const name of ['tildes', 'longer', 'other']) {
    t.alike(readSeeAlso(BLOCKS[name]), [], `${name}: no section`)
    t.is(withoutSeeAlso(BLOCKS[name]), BLOCKS[name], `${name}: nothing taken away`)
  }
  t.is(readSeeAlso(BLOCKS.oneline).length, 1, 'oneline: its section read')
  t.is(withSeeAlso(BLOCKS.oneline, readSeeAlso(BLOCKS.oneline)), BLOCKS.oneline, 'oneline: no second one')
  put(root, 'package.json', { workspaces: [], assemble: { platforms: [platform] } })
  const dir = withDispatcher(written(join(root, 'blocks'), {
    'package.json': { type: 'module', modules: [] },
    'README.md': '# own\n\nA stand-in.\n',
    'howto/own/pack/README.md': '# pack\n\nA package packed.\n',
    ...Object.fromEntries(Object.entries(BLOCKS).map(([n, text]) => [`pages/${n}/README.md`, text]))
  }))
  for (const time of ['an assembly', 'a second']) {
    await assemble(standInExec(), { protocol: 'package', action: 'assemble', uri: ['.'], args: [dir], flags: { root } })
    for (const [n, text] of Object.entries(BLOCKS)) t.is(read(dir, `pages/${n}/README.md`), text, `${n}, ${time}: the same`)
  }
})

test('a page with CRLF line ends: its code block\'s section left, its own read, written with its line ends, taken away; through the functions and through two assemblies, byte for byte', async (t) => {
  const crlf = text => text.replace(/\n/g, '\r\n')
  const block = crlf('# p\n\nA page.\n\n```markdown\n## See also\n\n- [no](no/)\n```\n\nKept.\n')
  const links = [{ name: 'pack', to: '../../howto/own/pack/', oneLiner: 'A package packed.' }]
  const both = block + crlf(section('- [pack](../../howto/own/pack/): A package packed.'))
  t.alike(readSeeAlso(block), [], 'its code block: no section')
  t.is(withoutSeeAlso(block), block, 'nothing taken away')
  t.is(withSeeAlso(block, links), both, 'written with its line ends')
  t.alike(readSeeAlso(both), links, 'read as written')
  t.is(withSeeAlso(both, []), block, 'taken away: as it was')
  put(root, 'package.json', { workspaces: [], assemble: { platforms: [platform] } })
  const menu = crlf('# menu\n\nA page with a menu.\n\n## Links\n\n- [below](below/): Below.\n\n## Usage\n\n- a point\n') + crlf(section('- [pack](../../howto/own/pack/): A package packed.'))
  const pages = { block, both, menu }
  const dir = withDispatcher(written(join(root, 'crlf'), {
    'package.json': { type: 'module', modules: [] },
    'README.md': '# own\n\nA stand-in.\n',
    'howto/own/pack/README.md': crlf('# pack\n\nA package packed.\n'),
    'pages/menu/below/README.md': crlf('# below\n\nBelow.\n'),
    ...Object.fromEntries(Object.entries(pages).map(([n, text]) => [`pages/${n}/README.md`, text]))
  }))
  for (const time of ['an assembly', 'a second']) {
    await assemble(standInExec(), { protocol: 'package', action: 'assemble', uri: ['.'], args: [dir], flags: { root } })
    for (const [n, text] of Object.entries(pages)) t.is(read(dir, `pages/${n}/README.md`), text, `${n}, ${time}: the same`)
  }
})

test('a page with many blank lines at its end, CRLF or not: one line end left, quickly', (t) => {
  for (const [name, end] of [['LF', '\n'], ['CRLF', '\r\n']]) {
    const page = ['# p', '', 'A page.', '', '', 'Kept.  '].join(end)
    const started = Date.now()
    t.is(withoutSeeAlso(page + end.repeat(20000)), page + end, `${name}: its blank lines gone, the rest as it was`)
    t.is(withoutSeeAlso(`${page}${end} \t${` ${end}`.repeat(20000)}`), page + end, `${name}: those of white space too`)
    t.ok(Date.now() - started < 1000, `${name}: under a second`)
  }
})

// A package and its base, each with a See also of its own on the page both
// have, the base's page moved on where told, a page new in the base with one.
const PJ = { name: 'base-own', base: 'haiccing/base-package-builder', owns: ['protocols/own/'] }
const OURS = section('- [ours](../howto/own/ours/): The package\'s.')
const THEIRS = section('- [theirs](../howto/theirs/): The base\'s.')
const base = (name, page = '# handlers/\n\nThe same.\n', extra = {}) => written(join(root, name, 'base-package-builder'), { 'package.json': { name: 'base-package-builder' }, 'handlers/README.md': page + THEIRS, 'test/run.js': '// runner\n', ...extra })
const own = { 'package.json': PJ, 'handlers/README.md': `# handlers/\n\nThe same.\n${OURS}`, 'test/run.js': '// runner\n' }
const form = (args, flags) => ({ protocol: 'package', action: 'x', uri: ['.'], args, flags })

test('a base update leaves it: the package\'s own kept, neither compared nor taken over, a page new from the base without one', async (t) => {
  const dir = written(join(root, 'updated'), own)
  const same = base('update-same')
  t.is(await baseUpdate(standInExec(), form([dir], { base: same })), `Same: the base folders of ${dir} are ${same}'s.`, 'the sections alone apart: the same')
  const moved = base('update-moved', '# handlers/\n\nMoved on.\n', { 'test/new/README.md': `# new\n\nNew.\n${THEIRS}` })
  t.alike((await baseUpdate(standInExec(), form([dir], { base: moved }))).split('\n').slice(1), ['Added: test/new/README.md', 'Changed: handlers/README.md'], 'what differs beside it')
  t.is(read(dir, 'handlers/README.md'), `# handlers/\n\nMoved on.\n${OURS}`, 'the base\'s page, the package\'s section')
  t.is(read(dir, 'test/new/README.md'), '# new\n\nNew.\n', 'a new page: without one')
  t.ok((await baseUpdate(standInExec(), form([dir], { base: moved }))).startsWith('Same: '), 'updated again: the same')
})

test('a comparison with a base ignores it: bundle/base-diff the same; bundle/base-push the base\'s kept, a page new to it without one', async (t) => {
  const same = base('diff-same')
  const file = bundleOf(join(root, 'same.bundle'), own)
  t.is(await baseDiff(standInExec(), form([file], { base: same })), `Same: the base folders ${file} carries are ${same}'s.`, 'base-diff: the same')
  t.ok((await basePush(standInExec(), form([file], { base: same }))).startsWith('Same: '), 'base-push: nothing to write')
  const hides = bundleOf(join(root, 'hides.bundle'), { ...own, 'package.json': { ...PJ, owns: ['handlers/'] } })
  t.absent((await baseDiff(standInExec(), form([hides], { base: same }))).includes('A merge may be in play'), 'an owned folder hiding the base\'s, the sections alone apart: no merge')
  const changed = bundleOf(join(root, 'changed.bundle'), { ...own, 'handlers/README.md': `# handlers/\n\nChanged.\n${OURS}`, 'test/new/README.md': `# new\n\nNew.\n${OURS}` })
  t.alike((await basePush(standInExec(), form([changed], { base: same }))).split('\n').slice(1), ['Added: test/new/README.md', 'Changed: handlers/README.md'], 'base-push: what differs beside it')
  t.is(read(same, 'handlers/README.md'), `# handlers/\n\nChanged.\n${THEIRS}`, 'the package\'s page, the base\'s section')
  t.is(read(same, 'test/new/README.md'), '# new\n\nNew.\n', 'a page new to it: without one')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
