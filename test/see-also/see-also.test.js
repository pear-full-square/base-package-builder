// external/see-also, package/see-also, on a stand-in package in a stand-in
// root (stand-in.js), a fresh one each test; a stand-in claude, a script
// the test writes, alone first on the PATH, answering what the test gives
// it and keeping what it is asked. The real one never asked. Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync, chmodSync, mkdirSync, existsSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import os from 'bare-os'
import { seeAlso } from '../../index.js'
import { filesOf } from '../../lib/generic.js'
import { standIn, put, standInExec } from '../stand-in.js'

const { root } = standIn('see-also-')
const PATH = os.getEnv('PATH')
const asked = join(root, 'asked')
put(root, 'bin/claude', `#!/bin/sh\ncat > "${asked}"\nif [ -f "${root}/edit" ]; then . "${root}/edit"; fi\ncat "${root}/answer"\nif [ -f "${root}/fails" ]; then echo 'Not logged in' >&2; exit 1; fi\n`)
chmodSync(join(root, 'bin', 'claude'), 0o755)
mkdirSync(join(root, 'empty'))

const PAGES = {
  'package.json': { name: 'own' },
  'README.md': '# own\n\nA stand-in package.\n\n## Usage\n\n- a point\n',
  'howto/README.md': '# howto/\n\nThe how-tos.\n',
  'howto/own/README.md': '# own\n\nIts how-tos.\n',
  'howto/own/pack/README.md': '# pack\n\nA package packed.\n',
  'howto/own/hooks/README.md': '# hooks\n\nA hook written.\n',
  'howto/own/app/README.md': '# app\n\nAn app made.\n',
  'mrepo/runtime/README.md': '# runtime\n\nThe runtime\'s data.\n',
  'modules/pear-full-square/m/README.md': '# m\n\nA module.\n'
}
let n = 0
function pkg (extra = {}) {
  const dir = join(root, `own-${n++}`)
  for (const [p, v] of Object.entries({ ...PAGES, ...extra })) put(dir, p, v)
  return dir
}
const read = (dir, p) => readFileSync(join(dir, p), 'utf8')
const texts = dir => Object.fromEntries(Object.entries(filesOf(dir)).map(([p, b]) => [p, b.toString()]))
// The action run, the stand-in's answer given; what it was asked, null not asked.
async function run (args, answer, { flags = {}, path = `${root}/bin:${PATH}`, exec = standInExec() } = {}) {
  rmSync(asked, { force: true })
  put(root, 'answer', answer)
  os.setEnv('PATH', path)
  try { return await seeAlso(exec, { protocol: 'package', action: 'see-also', uri: ['.'], args, flags }) } finally { os.setEnv('PATH', PATH) }
}
const HOOKS = 'howto/own/hooks/README.md'
const PACK = 'howto/own/pack/README.md'
const APP = 'howto/own/app/README.md'
const RUNTIME = 'mrepo/runtime/README.md'

test('written: the agent asked once, the links it answers written, each page\'s section its last, a line a link added', async (t) => {
  const dir = pkg()
  const exec = standInExec()
  const said = await run([dir], `${RUNTIME} -> ${HOOKS}\nREADME.md -> ${PACK}\nREADME.md -> ${APP}\n${APP} -> ${PACK}\n`, { exec })
  t.alike(said.split('\n'), [
    `Linked: ${dir}, its links to how-tos, 4 added, 0 removed, 0 kept.`,
    `Added: README.md -> ${APP}`,
    `Added: README.md -> ${PACK}`,
    `Added: ${APP} -> ${PACK}`,
    `Added: ${RUNTIME} -> ${HOOKS}`
  ], 'the outcome first, a link a line')
  t.is(read(dir, 'README.md'), `${PAGES['README.md']}\n## See also\n\n- [app](howto/own/app/): An app made.\n- [pack](howto/own/pack/): A package packed.\n`, 'the package\'s own page')
  t.is(read(dir, RUNTIME), `${PAGES[RUNTIME]}\n## See also\n\n- [hooks](../../howto/own/hooks/): A hook written.\n`, 'a page deeper, the path from its folder')
  t.is(read(dir, APP), `${PAGES[APP]}\n## See also\n\n- [pack](../pack/): A package packed.\n`, 'a how-to to another')
  t.is(read(dir, PACK), PAGES[PACK], 'a page with no link: as it was')
  t.alike(exec.entries.map(e => e.event), ['boundary', 'read', 'ask', 'place', 'write', 'linked'], 'its steps, its outcome')
})

test('removed: a link it no longer places gone, said, the section with its last link; the kept in their order, new ones after, by path', async (t) => {
  const dir = pkg()
  await run([dir], `README.md -> ${PACK}\nREADME.md -> ${HOOKS}\n${RUNTIME} -> ${HOOKS}`)
  put(dir, 'README.md', `${PAGES['README.md']}\n## See also\n\n- [pack](howto/own/pack/): Out of date.\n- [hooks](howto/own/hooks/): A hook written.\n`)
  t.alike((await run([dir], `README.md -> ${APP}\nREADME.md -> ${PACK}`)).split('\n'), [
    `Linked: ${dir}, its links to how-tos, 1 added, 2 removed, 1 kept.`,
    `Added: README.md -> ${APP}`,
    `Removed: README.md -> ${HOOKS}`,
    `Removed: ${RUNTIME} -> ${HOOKS}`
  ], 'a link kept counted only')
  t.is(read(dir, 'README.md'), `${PAGES['README.md']}\n## See also\n\n- [pack](howto/own/pack/): A package packed.\n- [app](howto/own/app/): An app made.\n`, 'the kept first, the new one after')
  t.is(read(dir, RUNTIME), PAGES[RUNTIME], 'its last link gone: no section')
})

test('what the agent is asked: the instruction word for word, every how-to and every page with its path, no ## See also, none under modules/, on its standard input whatever its length', async (t) => {
  const page = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'external', 'see-also', 'README.md'), 'utf8')
  const instruction = page.split('## Instruction\n\n')[1].split('\n\n## ')[0]
  const long = `# app\n\nAn app made.\n\n${'A long line of a how-to.\n'.repeat(10000)}`
  const dir = pkg({ [APP]: long })
  await run([dir], `README.md -> ${PACK}`)
  const first = readFileSync(asked, 'utf8')
  t.ok(first.startsWith(`${instruction}\n`), 'its page\'s instruction first')
  const given = [...first.matchAll(/^=== (.*)$/gm)].map(m => m[1])
  t.alike(given, [APP, HOOKS, PACK, 'README.md', 'howto/README.md', 'howto/own/README.md', RUNTIME], 'its how-tos, then its other pages, howto/\'s and a package\'s folder there among them')
  t.ok(first.includes(long), `whole, ${Buffer.byteLength(first)} bytes`)
  await run([dir], `README.md -> ${PACK}`)
  t.ok(read(dir, 'README.md').includes('## See also'), 'the section there')
  t.ok(readFileSync(asked, 'utf8') === first, 'a second run asked the same, so cold')
})

test('no link: NONE, every section removed; the same links in another order, nothing written', async (t) => {
  const dir = pkg()
  await run([dir], `README.md -> ${PACK}\nREADME.md -> ${APP}`)
  const before = texts(dir)
  const exec = standInExec()
  t.is(await run([dir], `README.md -> ${PACK}\nREADME.md -> ${APP}\nREADME.md -> ${APP}`, { exec }), `Linked: ${dir}, its links to how-tos, 0 added, 0 removed, 2 kept.`, 'nothing added, nothing removed')
  t.alike(texts(dir), before, 'as they were')
  t.is(exec.entries.find(e => e.event === 'write').line, 'Wrote 0 pages.', 'none written')
  t.is((await run([dir], 'NONE\n')).split('\n')[0], `Linked: ${dir}, its links to how-tos, 0 added, 2 removed, 0 kept.`, 'no link a good answer')
  t.is(read(dir, 'README.md'), PAGES['README.md'], 'the page as before it had any')
})

test('its answer refused: a page or a how-to not there, a page under modules/, a page linked to itself, a name every object has, no list of links, a page ending in a code block not closed; the agent failing, its last words; nothing written', async (t) => {
  const dir = pkg()
  const before = texts(dir)
  const good = `README.md -> ${PACK}\n`
  await t.exception(() => run([dir], `${good}gone/README.md -> ${PACK}`), /Refused: the agent's answer, nothing written\.\ngone\/README\.md: no such page$/, 'a page not there')
  await t.exception(() => run([dir], `${good}README.md -> howto/own/gone/README.md`), /howto\/own\/gone\/README\.md: no such how-to$/, 'a how-to not there')
  await t.exception(() => run([dir], `README.md -> ${RUNTIME}\nREADME.md -> howto/own/README.md`), /mrepo\/runtime\/README\.md: no such how-to\nhowto\/own\/README\.md: no such how-to$/, 'pages that are no how-to, each named')
  await t.exception(() => run([dir], `modules/pear-full-square/m/README.md -> ${PACK}`), /modules\/pear-full-square\/m\/README\.md: under modules\/$/, 'a page under modules/')
  await t.exception(() => run([dir], `${PACK} -> ${PACK}`), /linked to itself$/, 'a how-to to itself')
  for (const name of ['constructor', '__proto__']) await t.exception(() => run([dir], `${name} -> ${PACK}`), new RegExp(`\n${name}: no such page$`), `${name}: not a page`)
  await t.exception(() => run([dir], `Here are the links.\n${good}`), /no link: Here are the links\.$/, 'no list of links')
  await t.exception(() => run([dir], `${good}NONE`), /no link: NONE$/, 'none beside a link')
  await t.exception(() => run([dir], '\n'), /empty$/, 'an empty answer')
  const open = pkg({ [RUNTIME]: '# runtime\n\nThe data.\n\n```sh\nnot closed\n' })
  const was = texts(open)
  await t.exception(() => run([open], `${good}${RUNTIME} -> ${HOOKS}`), /mrepo\/runtime\/README\.md: a code block not closed$/, 'a page ending in a code block')
  t.alike(texts(open), was, 'nothing written there, the other page neither')
  t.ok((await run([open], good)).includes('1 added'), 'no link on that page: the others written')
  put(root, 'fails', '')
  await t.exception(() => run([dir], good), /Refused: no answer from the agent, nothing written: Not logged in$/, 'the agent failing')
  rmSync(join(root, 'fails'))
  t.alike(texts(dir), before, 'nothing written')
})

test('an edit while the agent is asked: kept, only the section set; a page or a how-to gone since left out, its links not written', async (t) => {
  const dir = pkg()
  put(root, 'edit', `printf '%s\\n' '' 'Written meanwhile.' >> "${dir}/README.md"\nprintf '%s\\n' '# hooks' '' 'Said anew.' > "${dir}/${HOOKS}"\nrm "${dir}/${RUNTIME}" "${dir}/${APP}"\n`)
  const said = await run([dir], `README.md -> ${HOOKS}\nREADME.md -> ${APP}\n${RUNTIME} -> ${PACK}`)
  rmSync(join(root, 'edit'))
  t.alike(said.split('\n').slice(1), [`Added: README.md -> ${HOOKS}`], 'what is there still, alone')
  t.is(read(dir, 'README.md'), `${PAGES['README.md']}\nWritten meanwhile.\n\n## See also\n\n- [hooks](howto/own/hooks/): Said anew.\n`, 'the edit kept, its section after it')
  t.is(read(dir, HOOKS), '# hooks\n\nSaid anew.\n', 'a page without a link: the edit as it is')
  t.absent(existsSync(join(dir, RUNTIME)) || existsSync(join(dir, APP)), 'the pages gone: not written again')
})

test('the boundary: no claude on the PATH, not a package, not given: refused, nothing written', async (t) => {
  const dir = pkg()
  const before = texts(dir)
  await t.exception(() => run([dir], 'NONE', { path: join(root, 'empty') }), /Refused: no claude on the PATH/, 'no claude')
  await t.exception(() => run([join(root, 'empty')], 'NONE'), /Refused: .*empty, not a package\./, 'not a package')
  await t.exception(() => run([], 'NONE'), /usage: see-also <package folder>/, 'not given')
  t.absent(existsSync(asked), 'nothing asked')
  t.alike(texts(dir), before, 'nothing written')
})

test('a dry run: the agent asked, what it would add and remove said, nothing written', async (t) => {
  const dir = pkg()
  await run([dir], `README.md -> ${PACK}`)
  const before = texts(dir)
  t.alike((await run([dir], `README.md -> ${APP}`, { flags: { 'dry-run': true } })).split('\n'), [
    `Dry run: ${dir}, its links to how-tos, 1 added, 1 removed, 0 kept, nothing written.`,
    `Added: README.md -> ${APP}`,
    `Removed: README.md -> ${PACK}`
  ], 'said')
  t.ok(existsSync(asked), 'asked')
  t.alike(texts(dir), before, 'nothing written')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
