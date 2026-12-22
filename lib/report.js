// A package's test report: test-reports/<set>/<set>.json in its folder, a
// folder a set, full's the proof that its full set passed; written by the
// set's run in the package's main.js (lib/dispatcher.js writes render into
// it, this file its format's one home): from the package only on failure,
// without content; from the bundle always, carried in its bundle.
//   { package, content, bare, date, set, ok, units }
//     content   the bundle's content it certifies (the manifest's: a hash
//               of everything in the bundle but its test reports)
//     units     each unit of the set: its tests, its asserts, its failures
// statusOf(folder, content, set = 'full'): the report against a bundle's content:
//   current   it names that content and passed
//   failed    it names that content and did not pass
//   stale     it names another content: the package changed since
//   none      no report
// Beside it the same report to read, test-reports/<set>/<set>.md: a sentence, an
// overview table, a table of the units, the failures when there are any;
// written from the JSON (render), never by hand; its last sentence names
// its <set>.json and who wrote it, read from content: the pre-release with
// it, a development run without.
// docs: the package's test-reports/README.md.
import { readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'

// A failure in a line (written into each package's main.js, summary's):
// its test, then each failed assert with its values; a test that ended
// with no result said; an older report's text as it is.
export const failureLine = f => typeof f === 'string' ? f : [f.test, ...(f.died ? ['(ended with no result: a throw or a timeout)'] : []), ...(f.asserts ?? []).map(a => `${a.message}${a.actual != null || a.expected != null ? ` (actual ${a.actual ?? '-'}, expected ${a.expected ?? '-'})` : ''}`)].join(' | ')

// A set's report, as data and to read: test-reports/<set>/<set>.json and .md.
export const reportPath = (set = 'full') => join('test-reports', set, `${set}.json`)
export const readablePath = (set = 'full') => join('test-reports', set, `${set}.md`)
export const REPORT = reportPath()
export const READABLE = readablePath()

// The report to read, from the report: Markdown.
export function render (r) {
  const units = r.units ?? []
  const sum = k => units.reduce((a, u) => [a[0] + (u[k]?.passed ?? 0), a[1] + (u[k]?.total ?? 0)], [0, 0])
  const [tp, tt] = sum('tests')
  const [ap, at] = sum('asserts')
  const passed = units.filter(u => u.ok).length
  const of = c => c ? `${c.passed} of ${c.total}` : 'none reported'
  const when = `${r.date.slice(0, 10)} ${r.date.slice(11, 16)} UTC`
  const failures = units.filter(u => !u.ok)
  const L = [
    `# Test report: ${r.package}`,
    '',
    r.ok
      ? `The package passed its \`${r.set}\` set: all ${units.length} units, ${tp} of ${tt} tests and ${ap} of ${at} asserts.`
      : `The package did not pass its \`${r.set}\` set: ${passed} of ${units.length} units passed, ${tp} of ${tt} tests and ${ap} of ${at} asserts.`,
    '',
    '| | |',
    '|---|---|',
    `| Package | \`${r.package}\` |`,
    `| Set | \`${r.set}\` |`,
    `| Result | ${r.ok ? 'passed' : 'failed'} |`,
    `| Units | ${passed} of ${units.length} passed |`,
    `| Tests | ${tp} of ${tt} passed |`,
    `| Asserts | ${ap} of ${at} passed |`,
    `| Run | ${when} |`,
    `| Bare | ${r.bare} |`,
    ...(r.content ? [`| Content | \`${r.content}\` |`] : []),
    '',
    '## Units',
    '',
    '| Unit | Result | Tests | Asserts |',
    '|---|---|---|---|',
    ...units.map(u => `| \`${u.unit}\` | ${u.ok ? 'passed' : 'failed'} | ${of(u.tests)} | ${of(u.asserts)} |`)
  ]
  if (failures.length) {
    L.push('', '## Failures', '')
    for (const u of failures) for (const f of (u.failures?.length ? u.failures : ['failed, no test named'])) L.push(`- \`${u.unit}\`: ${failureLine(f)}`)
  }
  L.push('', r.content
    ? `Written by the package's pre-release from \`${r.set}.json\`, beside it. The content is the hash of the bundle that was tested, its test reports left out.`
    : `Written by a development run from \`${r.set}.json\`, beside it: a run from the package, no bundle, so no content.`, '')
  return L.join('\n')
}

export function reportOf (folder, set = 'full') {
  const f = join(folder, reportPath(set))
  if (!existsSync(f)) return null
  // catch: a report that does not read: none
  try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return null }
}

export function statusOf (folder, content, set = 'full') {
  const r = reportOf(folder, set)
  if (!r) return 'none'
  if (r.content !== content) return 'stale'
  return r.ok === true ? 'current' : 'failed'
}
