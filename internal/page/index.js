// page: what the two sections written on a page share, its ## Links
// (lib/links.js) and its ## See also (internal/see-also/): a package's
// pages, a page's lines and one-liner, a link's line (README.md beside it).
// A page's path is from the package's top.
import { posix } from 'bare-path'
import { walk } from '../../lib/walk.js'

const { dirname, join } = posix

export const PAGE = 'README.md'
export const isPage = path => path === PAGE || path.endsWith(`/${PAGE}`)

// Left out, with all below them: hidden folders, installed third-party code.
export const hidden = name => name.startsWith('.') || name === 'node_modules'

export const pagesOf = folder => walk(folder, { skip: (r, name) => r === 'modules' || hidden(name) }).filter(f => f.link === undefined && isPage(f.path)).map(f => f.path)

// A code block's opening fence: three backticks or tildes or more; a line
// whose text and closing fence follow on it opens none. Read without its
// trailing white space, the \r of a CRLF page among it.
function openingOf (line) {
  const m = line.trimEnd().match(/^\s*(`{3,}|~{3,})(.*)$/s)
  if (!m) return null
  return m[2].includes(m[1][0] === '`' ? '`' : '~~~') ? null : m[1]
}
// Whether a line closes the block a fence opened: the same mark, as long or
// longer, alone.
function closes (line, fence) {
  const mark = line.trim()
  return mark.length >= fence.length && [...mark].every(c => c === fence[0])
}

export function linesOf (text) {
  let fence = null
  return text.split('\n').map(line => {
    if (fence === null) {
      fence = openingOf(line)
      return { line, code: fence !== null }
    }
    if (closes(line, fence)) fence = null
    return { line, code: true }
  })
}

// Null too where the page goes on with a heading or a code block.
export function oneLinerOf (text) {
  const lines = linesOf(text)
  const after = lines.slice(lines.findIndex(l => !l.code && l.line.startsWith('# ')) + 1)
  const from = after.findIndex(l => l.line.trim())
  if (from === -1 || after[from].code || after[from].line.trim().startsWith('#')) return null
  const end = after.findIndex((l, i) => i > from && (l.code || !l.line.trim()))
  return after.slice(from, end === -1 ? after.length : end).map(l => l.line.trim()).join(' ')
}

export const lineOf = ({ name, to, oneLiner }) => `- [${name}](${to})${oneLiner ? `: ${oneLiner}` : ''}`

export function targetOf (page, to) {
  const path = join(dirname(page), to)
  return path.endsWith('.md') ? path : join(path, PAGE)
}
