// see-also: a page's ## See also, the system's section, read, written,
// refreshed and set aside (README.md beside it; its form, the builder's
// README.md, READMEs, rule 11). A page's text its rest and the section, its
// last; a section elsewhere on the page read as it is, written last.
import { readFileSync, writeFileSync, existsSync } from 'bare-fs'
import { join, posix } from 'bare-path'
import { pagesOf, linesOf, lineOf, oneLinerOf, targetOf } from '../page/index.js'

const SEE_ALSO = '## See also'
const HEADING = /^## \s*See also\s*$/
const LINK = /^- \[([^\]]+)\]\(([^)\s]+)\)(?::(?:\s+(.*))?)?\s*$/s

// A page's lines in two: those of the section, from its heading to the next
// one, and the rest. -> { section, rest }, each [{ line, code }]
function apart (text) {
  const section = []
  const rest = []
  let inside = false
  for (const l of linesOf(text)) {
    if (!l.code && /^#{1,2} /.test(l.line)) inside = HEADING.test(l.line)
    if (inside) section.push(l)
    else rest.push(l)
  }
  return { section, rest }
}
// A page's line end, its first line's: a section is written with it.
const endOf = text => /^[^\n]*\r\n/.test(text) ? '\r\n' : '\n'
// A text ending in one newline, the blank lines at its end gone: from the
// first line end of its trailing white space on, found from the end, so a
// page of many blank lines is read once.
function ended (text, end) {
  let from = text.length
  while (from > 0 && ' \t\r\n'.includes(text[from - 1])) from--
  return `${text.slice(0, from)}${text.slice(from).replace(/\r?\n.*$/s, '')}${end}`
}

export function readSeeAlso (text) {
  return apart(text).section.flatMap(({ line, code }) => {
    const m = code ? null : line.match(LINK)
    return m ? [{ name: m[1], to: m[2], oneLiner: m[3]?.trim() || null }] : []
  })
}

export function withoutSeeAlso (text) {
  return ended(apart(text).rest.map(l => l.line).join('\n'), endOf(text))
}

export function withSeeAlso (text, links) {
  if (!links.length) return apart(text).section.length ? withoutSeeAlso(text) : text
  const end = endOf(text)
  return [withoutSeeAlso(text), SEE_ALSO, '', ...links.map(lineOf), ''].join(end)
}

// A link to a page written again from it: its folder's name, its one-liner;
// none where the page is gone, or is not the package's.
function refreshed (folder, page, { to }) {
  const target = targetOf(page, to)
  if (target.startsWith('../') || !existsSync(join(folder, target))) return []
  return [{ name: posix.basename(posix.dirname(target)), to, oneLiner: oneLinerOf(readFileSync(join(folder, target), 'utf8')) }]
}

export function refreshSeeAlso (folder) {
  const written = []
  for (const page of pagesOf(folder)) {
    const file = join(folder, page)
    const text = readFileSync(file, 'utf8')
    const next = withSeeAlso(text, readSeeAlso(text).flatMap(l => refreshed(folder, page, l)))
    if (next !== text) { writeFileSync(file, next); written.push(page) }
  }
  return written
}
