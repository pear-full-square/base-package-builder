// A package's test report read against a bundle's content (lib/README.md):
// test-reports/<set>/<set>.json in its folder, a folder a set, full's the
// proof that its full set passed; written by the set's run in the
// package's main.js, the fixed dispatcher, its format's one home
// dispatcher/report.js (render, failureLine): from the package only on
// failure, without content; from the bundle always, carried in its bundle.
//   { package, content, bare, date, set, ok, units }
//     content   the bundle's content it certifies (the manifest's: a hash
//               of everything in the bundle but its test reports)
//     units     each unit of the set: its tests, its asserts, its failures
// statusOf(folder, content, set = 'full'): the report against a bundle's
// content, read by the release:
//   current   it names that content and passed
//   failed    it names that content and did not pass
//   stale     it names another content: the package changed since
//   none      no report
// Beside it the same report to read, test-reports/<set>/<set>.md, written
// from the JSON, never by hand.
// docs: the package's test-reports/README.md.
import { readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'

// A set's report, as data and to read: test-reports/<set>/<set>.json and .md.
export const reportPath = (set = 'full') => join('test-reports', set, `${set}.json`)
export const readablePath = (set = 'full') => join('test-reports', set, `${set}.md`)
export const REPORT = reportPath()
export const READABLE = readablePath()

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
