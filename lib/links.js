// A package's menus (lib/README.md; README.md, "Links generated"): every
// page's `## Links`, written by package/assemble over the package's full
// structure, every page but those under modules/, which is written with the
// modules, a line a module. A page is a folder's README.md. Its menu: a
// line a nearest page below, a folder without a page passed over,
// `- [<name>](<path>/): <one-liner>`, its name its folder's, its one-liner
// that page's first paragraph, its name alone where it has none; the lines
// in the order the page has them, a new page's after them in path order, a
// gone page's dropped; a link passing over a page (against README rule 6)
// kept as it is after them; anything else in it not a menu's, dropped. No
// page below, no menu. The menu the page's first section: placed before its
// first `##` heading when it has none. The same at a second run, byte for
// byte. Every page's `## See also` refreshed with them (internal/see-also/).
//   writeModulesPage(folder, { modules, thirdParty, platforms }) -> its path
//   writeLinks(folder) -> the pages written, relative paths
//   menuOf(folder, dir, text) -> the menu's lines
//   withMenu(text, menu) -> the page's text with it
import { readFileSync, writeFileSync, readdirSync, lstatSync, existsSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { refreshSeeAlso } from '../internal/see-also/index.js'
import { PAGE, hidden, pagesOf, linesOf, oneLinerOf, lineOf } from '../internal/page/index.js'

const MENU = '## Links'

const hasPage = dir => existsSync(join(dir, PAGE))

// A page's line in a menu: its folder's name, its path, its one-liner.
const lineTo = (dir, rel) => lineOf({ name: rel.split('/').pop(), to: `${rel}/`, oneLiner: oneLinerOf(readFileSync(join(dir, rel, PAGE), 'utf8')) })

// The nearest pages below a folder, each its folder's path from it: a
// folder's below with its page, or those below it without one.
function nearestBelow (dir, at = '') {
  return readdirSync(join(dir, at)).filter(n => !hidden(n)).map(n => at ? `${at}/${n}` : n).filter(p => lstatSync(join(dir, p)).isDirectory())
    .flatMap(p => hasPage(join(dir, p)) ? [p] : nearestBelow(dir, p)).sort()
}

// A menu line's target, `./` and the closing `/` taken off; null if not a
// link line.
const LINK = /^- \[[^\]]*\]\(([^)\s]*)\)/
const targetOf = line => { const m = LINK.exec(line); return m ? m[1].replace(/^\.\//, '').replace(/\/$/, '') : null }
// A path to below: relative, not up, no address.
const isBelow = t => t !== null && !t.startsWith('../') && !t.startsWith('/') && !/^[a-z][a-z0-9+.-]*:/i.test(t)

// The page's `## Links` section: { at, end } (end the next heading's line,
// or the page's end), or null.
function sectionOf (lines) {
  const at = lines.findIndex(l => !l.code && l.line.trim() === MENU)
  if (at === -1) return null
  const next = lines.findIndex((l, i) => i > at && !l.code && /^#{1,2} /.test(l.line))
  return { at, end: next === -1 ? lines.length : next }
}

// A page's menu: the nearest pages' lines, in its order, then new ones by
// path, then its links passing over a page.
export function menuOf (folder, dir, text) {
  const at = join(folder, dir)
  const below = nearestBelow(at)
  const lines = linesOf(text)
  const s = sectionOf(lines)
  const had = s ? lines.slice(s.at + 1, s.end).map(l => l.line.trimEnd()) : []
  const order = had.map(targetOf).filter(t => below.includes(t))
  const paths = [...new Set(order), ...below.filter(p => !order.includes(p))]
  const passesOver = t => isBelow(t) && t.includes('/') && !below.includes(t) && hasPage(join(at, t))
  return [...paths.map(p => lineTo(at, p)), ...had.filter(l => passesOver(targetOf(l)))]
}

// The page's text with its menu: in the section's place, or before its
// first `##` heading, its lines ended as the page's first is; the section
// gone when the menu is empty.
export function withMenu (text, menu) {
  const lines = linesOf(text)
  const s = sectionOf(lines)
  if (!s && !menu.length) return text
  const first = lines.findIndex(l => !l.code && l.line.startsWith('## '))
  const { at, end } = s || { at: first === -1 ? lines.length : first, end: first === -1 ? lines.length : first }
  const trimmed = xs => { const ys = [...xs]; while (ys.length && !ys.at(-1).trim()) ys.pop(); return ys }
  const head = trimmed(lines.slice(0, at).map(l => l.line))
  const tail = trimmed(lines.slice(end).map(l => l.line))
  const cr = lines[0].line.endsWith('\r') ? '\r' : ''
  const section = menu.length ? ['', MENU, '', ...menu].map(l => l + cr) : []
  return [...head, ...section, ...(tail.length ? [cr, ...tail] : []), ''].join('\n')
}

// Every page's menu written, its See also refreshed; a page left as it is
// when it holds both already.
export function writeLinks (folder) {
  const written = []
  for (const page of pagesOf(folder)) {
    const file = join(folder, page)
    const text = readFileSync(file, 'utf8')
    const next = withMenu(text, menuOf(folder, dirname(page), text))
    if (next !== text) { writeFileSync(file, next); written.push(page) }
  }
  return [...new Set([...written, ...refreshSeeAlso(folder)])].sort()
}

// modules/README.md, written with the modules: its one-liner, a line a
// module (its name, its one-liner), then its points.
export function writeModulesPage (folder, { modules, thirdParty, platforms }) {
  const out = join(folder, 'modules')
  const listed = xs => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs.join('')
  const menu = [...modules].sort().filter(p => hasPage(join(out, p))).map(p => lineTo(out, p))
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
