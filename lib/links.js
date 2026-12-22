// A package's menus (lib/README.md; README.md, "Links generated"): every
// page's `## Links`, written by package/assemble over the package's full
// structure, every page but those under modules/, which is written with the
// modules, a line a module. A page is a folder's README.md. Its menu: a
// line a folder below with a page, `- [<name>](<name>/): <one-liner>`, its
// one-liner that page's first paragraph, its name alone where it has none;
// the lines in the order the page has them, a new folder's after them in
// name order, a gone folder's dropped; a jump link, a link further down
// (README rule 8), kept as it is after them; anything else in it not a
// menu's, dropped. No folder below and no jump link, no menu. The menu the
// page's first section: placed before its first `##` heading when it has
// none. A folder with no page gives no line (mrepo/'s layers). The same at
// a second run, byte for byte.
//   writeModulesPage(folder, { modules, thirdParty, platforms }) -> its path
//   writeLinks(folder) -> the pages written, relative paths
//   menuOf(folder, dir, text) -> the menu's lines
//   withMenu(text, menu) -> the page's text with it
//   oneLinerOf(text) -> the page's one-liner, or null
import { readFileSync, writeFileSync, readdirSync, lstatSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import { walk } from './walk.js'

export const PAGE = 'README.md'
const MENU = '## Links'

// Left out, with all below them: hidden folders, installed third-party code.
const hidden = name => name.startsWith('.') || name === 'node_modules'

// A page's lines, each with whether it sits in a fenced code block (a
// heading there is not one).
function linesOf (text) {
  let fenced = false
  return text.split('\n').map(line => {
    const fence = /^\s*```/.test(line)
    if (fence) fenced = !fenced
    return { line, code: fenced || fence }
  })
}

// Its first paragraph after its title, a line; none when the page goes on
// with a heading, a code block or nothing.
export function oneLinerOf (text) {
  const lines = text.split('\n')
  let i = lines.findIndex(l => l.startsWith('# ')) + 1
  while (i < lines.length && !lines[i].trim()) i++
  const para = []
  while (i < lines.length && lines[i].trim()) para.push(lines[i++].trim())
  if (!para.length || para[0].startsWith('#') || para[0].startsWith('```')) return null
  return para.join(' ')
}

// A folder's line: its name, its target, its page's one-liner.
function lineOf (dir, rel) {
  const one = oneLinerOf(readFileSync(join(dir, rel, PAGE), 'utf8'))
  const name = rel.split('/').pop()
  return `- [${name}](${rel}/)${one ? `: ${one}` : ''}`
}

// The folders below a page's folder with a page, by name.
function foldersOf (dir) {
  return readdirSync(dir).filter(n => !hidden(n) && lstatSync(join(dir, n)).isDirectory() && existsSync(join(dir, n, PAGE))).sort()
}

// A menu line's target, `./` and the closing `/` taken off; null if not a
// link line.
const LINK = /^- \[[^\]]*\]\(([^)\s]*)\)/
const targetOf = line => { const m = LINK.exec(line); return m ? m[1].replace(/^\.\//, '').replace(/\/$/, '') : null }
// Further down: a relative path of two folders or more.
const isJump = t => t !== null && t.includes('/') && !t.startsWith('../') && !t.startsWith('/') && !/^[a-z][a-z0-9+.-]*:/i.test(t)

// The page's `## Links` section: { at, end } (end the next heading's line,
// or the page's end), or null.
function sectionOf (lines) {
  const at = lines.findIndex(l => !l.code && l.line.trim() === MENU)
  if (at === -1) return null
  const next = lines.findIndex((l, i) => i > at && !l.code && /^#{1,2} /.test(l.line))
  return { at, end: next === -1 ? lines.length : next }
}

// A page's menu: its folders' lines, in its order, then new ones by name,
// then its jump links.
export function menuOf (folder, dir, text) {
  const at = join(folder, dir)
  const folders = foldersOf(at)
  const lines = linesOf(text)
  const s = sectionOf(lines)
  const had = s ? lines.slice(s.at + 1, s.end).map(l => l.line) : []
  const order = had.map(targetOf).filter(t => folders.includes(t))
  const names = [...new Set(order), ...folders.filter(n => !order.includes(n))]
  return [...names.map(n => lineOf(at, n)), ...had.filter(l => isJump(targetOf(l)))]
}

// The page's text with its menu: in the section's place, or before its
// first `##` heading; the section gone when the menu is empty.
export function withMenu (text, menu) {
  const lines = linesOf(text)
  const s = sectionOf(lines)
  if (!s && !menu.length) return text
  const first = lines.findIndex(l => !l.code && l.line.startsWith('## '))
  const { at, end } = s || { at: first === -1 ? lines.length : first, end: first === -1 ? lines.length : first }
  const trimmed = xs => { const ys = [...xs]; while (ys.length && !ys.at(-1).trim()) ys.pop(); return ys }
  const head = trimmed(lines.slice(0, at).map(l => l.line))
  const tail = trimmed(lines.slice(end).map(l => l.line))
  const section = menu.length ? ['', MENU, '', ...menu] : []
  return [...head, ...section, ...(tail.length ? ['', ...tail] : []), ''].join('\n')
}

// Every page of the package but those under modules/: its folder's path,
// '' for the root.
const pagesOf = folder => walk(folder, { skip: (r, name) => r === 'modules' || hidden(name) }).filter(f => !f.link && (f.path === PAGE || f.path.endsWith(`/${PAGE}`))).map(f => f.path.slice(0, -PAGE.length).replace(/\/$/, ''))

// Every page's menu written; a page left as it is when it holds it already.
export function writeLinks (folder) {
  const written = []
  for (const dir of pagesOf(folder)) {
    const file = join(folder, dir, PAGE)
    const text = readFileSync(file, 'utf8')
    const next = withMenu(text, menuOf(folder, dir, text))
    if (next !== text) { writeFileSync(file, next); written.push(join(dir, PAGE)) }
  }
  return written
}

// modules/README.md, written with the modules: its one-liner, a line a
// module (its name, its one-liner), then its points.
export function writeModulesPage (folder, { modules, thirdParty, platforms }) {
  const out = join(folder, 'modules')
  const listed = xs => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs.join('')
  const menu = [...modules].sort().filter(p => existsSync(join(out, p, PAGE))).map(p => lineOf(out, p))
  const file = join(out, PAGE)
  writeFileSync(file, [
    '# modules/',
    '',
    'The package\'s code: its modules and the third-party code they use.',
    ...(menu.length ? ['', MENU, '', ...menu] : []),
    '',
    '## Modules',
    '',
    '- **Assembled**: from the modules `package.json` names, all the way down, never edited by hand.',
    '- **Their tests**: each module carries its own, run by the package\'s modules test.',
    `- **Third-party code**: \`node_modules/\`, ${thirdParty} modules for ${listed(platforms)}, each recorded in \`third-party.json\`.`,
    '- **Found by name**: the modules find each other through links in `node_modules/`.',
    ''
  ].join('\n'))
  return file
}
