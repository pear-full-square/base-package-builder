// see-also: package/see-also, a package's how-tos linked from the pages
// whose reader needs them (README.md beside it). The agent is given every
// how-to and every page a link may go on, their ## See also left out, and
// answers with the links; the code checks each and writes the sections
// (internal/see-also/), each page read again, as it may have been edited
// while the agent was asked. A dry run: the agent asked, what it would add and
// remove said, nothing written.
// The only file of this module importing base-package-builder-test by name,
// and imported by index.js alone (README.md, "Module imports"): a
// pre-release runs this module's working copy over the last release's test
// module, which may not have what is imported here.
import { readFileSync, writeFileSync, existsSync, statSync } from 'bare-fs'
import { join, posix } from 'bare-path'
import { agentOf, ask } from 'base-package-builder-test'
import { readSeeAlso, withSeeAlso, withoutSeeAlso } from '../../internal/see-also/index.js'
import { PAGE, pagesOf, linesOf, oneLinerOf, targetOf } from '../../internal/page/index.js'
import { answered } from '../compare/index.js'

const { dirname, basename, relative } = posix
const USAGE = 'usage: see-also <package folder>'
const HOWTO = 'howto'

// What the agent is told, README.md's "Instruction", word for word.
const INSTRUCTION = 'Read every how-to of the package. Place a See also link on a page only where you are highly confident that its reader needs that how-to. Link one how-to to another only where the second is needed to carry out the first. The package\'s own `README.md` counts as a page. No link is a good answer.'
const NONE = 'NONE'

// The boundary, checked once: the package folder a package, an agent on the
// machine. -> the agent.
function boundary (folder) {
  if (typeof folder !== 'string') throw new Error(USAGE)
  if (!existsSync(join(folder, 'package.json')) || !statSync(join(folder, 'package.json')).isFile()) throw new Error(`Refused: ${folder}, not a package.`)
  const agent = agentOf()
  if (!agent) throw new Error('Refused: no claude on the PATH, the agent that places the links.')
  return agent
}

// The package's pages, those under modules/ apart, and its how-tos among
// them: below howto/, no page below (howto/README.md, Structure).
// -> { texts: { <page>: text }, howtos: [<page>] }
function read (folder) {
  const pages = pagesOf(folder)
  const isHowto = p => p.startsWith(`${HOWTO}/`) && p !== `${HOWTO}/${PAGE}` && !pages.some(q => q !== p && q.startsWith(`${dirname(p)}/`))
  return { texts: Object.fromEntries(pages.map(p => [p, readFileSync(join(folder, p), 'utf8')])), howtos: pages.filter(isHowto) }
}

// The request put to the agent: the instruction, the how-tos, the other
// pages, and the answer asked for.
function requestOf ({ texts, howtos }) {
  const given = pages => pages.flatMap(p => [`=== ${p}`, '', withoutSeeAlso(texts[p])])
  return [
    INSTRUCTION,
    '',
    'The package is given below, each page after a line === <path>: its how-tos first, then its other pages. A link may go on any of them.',
    '',
    '# The how-tos',
    '',
    ...given(howtos),
    '# The other pages',
    '',
    ...given(Object.keys(texts).filter(p => !howtos.includes(p))),
    '# The answer',
    '',
    `Answer with the links alone, a line a link, <the page's path> -> <the how-to's path>, each path as given above, nothing before or after them. With no link to place, answer with the one line ${NONE}.`
  ].join('\n')
}

const refused = problems => new Error(['Refused: the agent\'s answer, nothing written.', ...problems].join('\n'))

// The agent's answer, each link checked. -> [{ page, howto }]; refused, each
// problem named: a line that is no link, a page or a how-to not there.
function linksOf (answer, { texts, howtos }) {
  const lines = answer.split('\n').map(l => l.trim()).filter(Boolean)
  if (lines.length === 1 && lines[0] === NONE) return []
  const links = lines.map(line => { const m = line.match(/^(.+?) -> (.+)$/); return { line, page: m?.[1], howto: m?.[2] } })
  const problemOf = ({ line, page, howto }) => {
    if (!page) return `no link: ${line.slice(0, 120)}`
    if (page.startsWith('modules/')) return `${page}: under modules/`
    if (!Object.hasOwn(texts, page)) return `${page}: no such page`
    if (!howtos.includes(howto)) return `${howto}: no such how-to`
    return page === howto ? `${page}: linked to itself` : null
  }
  const problems = lines.length ? links.map(problemOf).filter(Boolean) : ['empty']
  if (problems.length) throw refused(problems)
  return links
}

// The pages the agent was given as they are now: { <page>: text }, those
// gone since left out.
const readAgain = (folder, pages) => Object.fromEntries(pages.filter(p => existsSync(join(folder, p))).map(p => [p, readFileSync(join(folder, p), 'utf8')]))

// Whether a page ends in a code block not closed: a line after it in code.
const endsInCode = text => linesOf(`${withoutSeeAlso(text)}\n`).at(-1).code

// Each page's links as they are and as the agent places them: those kept in
// the order they have, new ones after, by path. -> [{ page, added, removed,
// kept, text, next }], the first three how-tos' pages, next the page's text
// with its links; refused, each named: a page its section would stand in a
// code block of.
function placed (texts, links) {
  const there = links.filter(l => Object.hasOwn(texts, l.page) && Object.hasOwn(texts, l.howto))
  const open = [...new Set(there.map(l => l.page))].filter(p => endsInCode(texts[p]))
  if (open.length) throw refused(open.map(p => `${p}: a code block not closed`))
  return Object.entries(texts).map(([page, text]) => {
    const had = [...new Set(readSeeAlso(text).map(l => targetOf(page, l.to)))]
    const wanted = new Set(there.filter(l => l.page === page).map(l => l.howto))
    const kept = had.filter(h => wanted.has(h))
    const added = [...wanted].filter(h => !had.includes(h)).sort()
    const linkTo = h => ({ name: basename(dirname(h)), to: `${relative(`/${dirname(page)}`, `/${dirname(h)}`)}/`, oneLiner: oneLinerOf(texts[h]) })
    return { page, added, removed: had.filter(h => !wanted.has(h)), kept, text, next: withSeeAlso(text, [...kept, ...added].map(linkTo)) }
  })
}

export async function seeAlso (exec, { args, flags }) {
  const [folder] = args
  const dry = flags['dry-run'] === true
  const agent = await exec.step('boundary', `Checked ${folder}, its agent found.`, () => boundary(folder))
  const pkg = await exec.step('read', p => `${p.howtos.length} how-tos, ${Object.keys(p.texts).length} pages.`, () => read(folder))
  const { ok, answer, why } = await exec.step('ask', a => a.ok ? 'The agent answered.' : `The agent failed: ${a.why}`, () => ask(agent, requestOf(pkg)))
  if (!ok) throw new Error(`Refused: no answer from the agent, nothing written: ${why}`)
  const pages = await exec.step('place', p => `${p.filter(x => x.added.length || x.removed.length).length} pages with other links.`, () => placed(readAgain(folder, Object.keys(pkg.texts)), linksOf(answer, pkg)))
  const said = (what, key) => pages.flatMap(p => p[key].map(h => `${what}: ${p.page} -> ${h}`))
  const added = said('Added', 'added')
  const removed = said('Removed', 'removed')
  const counted = `${added.length} added, ${removed.length} removed, ${pages.reduce((n, p) => n + p.kept.length, 0)} kept`
  if (dry) return answered(exec, 'dryRun', [`Dry run: ${folder}, its links to how-tos, ${counted}, nothing written.`, ...added, ...removed].join('\n'))
  await exec.step('write', n => `Wrote ${n} pages.`, () => {
    const changed = pages.filter(p => p.next !== p.text)
    for (const p of changed) writeFileSync(join(folder, p.page), p.next)
    return changed.length
  })
  return answered(exec, 'linked', [`Linked: ${folder}, its links to how-tos, ${counted}.`, ...added, ...removed].join('\n'))
}
