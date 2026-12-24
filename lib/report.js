// A package's test report read against a bundle's content (lib/README.md):
// test-reports/<name>/<name>.json in its folder, a folder a name run, full's
// the proof that its full composite passed; written by the test run of the
// name, base-package-builder-test's, its format's one home that module's
// lib/report.js (render, failureLine): from the package only on failure,
// without content; from the bundle always, carried in its bundle.
//   { package, content, bare, date, set, ok, units, knownIssues }
//     content   the bundle's content it certifies (the manifest's: a hash
//               of everything in the bundle but its test reports)
//     set       the name run
//     units     each unit of the run: its tests, its asserts, its failures
//     knownIssues  the known issues within the package, { page, issue }
// statusOf(folder, content, name = 'full'): the report against a bundle's
// content, read by the release:
//   current   it names that content and passed
//   failed    it names that content and did not pass
//   stale     it names another content: the package changed since
//   none      no report
// Beside it the same report to read, test-reports/<name>/<name>.md, written
// from the JSON, never by hand.
// docs: the package's test-reports/README.md.
import { readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'

// A name's report, as data and to read: test-reports/<name>/<name>.json and .md.
export const reportPath = (name = 'full') => join('test-reports', name, `${name}.json`)
export const readablePath = (name = 'full') => join('test-reports', name, `${name}.md`)
export const REPORT = reportPath()
export const READABLE = readablePath()

export function reportOf (folder, name = 'full') {
  const f = join(folder, reportPath(name))
  if (!existsSync(f)) return null
  // catch: a report that does not read: none
  try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return null }
}

export function statusOf (folder, content, name = 'full') {
  const r = reportOf(folder, name)
  if (!r) return 'none'
  if (r.content !== content) return 'stale'
  return r.ok === true ? 'current' : 'failed'
}
