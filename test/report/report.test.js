// The test reports' place (lib/report.js, package-bundle.js's isReport): a
// folder a name run, test-reports/<name>/, its report as data and to read;
// a stand-in package's report read from there, by name, in a stand-in root
// (stand-in.js). render's tests the dispatcher test's, with render
// (package-builder/dispatcher/dispatcher). Removed after.
import test, { hook } from 'brittle'
import { rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { REPORT, READABLE, reportOf, statusOf, isReport } from '../../index.js'
import { standIn, put } from '../stand-in.js'

const { root } = standIn('report-')

test('a folder a name: full\'s report in test-reports/full/, as data and to read', (t) => {
  t.is(REPORT, join('test-reports', 'full', 'full.json'), 'as data: full/full.json')
  t.is(READABLE, join('test-reports', 'full', 'full.md'), 'to read: full/full.md')
  const pkg = join(root, 'pkg')
  put(pkg, 'test-reports/full.json', { content: 'old', ok: true })
  t.is(statusOf(pkg, 'old'), 'none', 'a report beside the folders: not read')
  put(pkg, REPORT, { content: 'c', ok: true })
  t.is(reportOf(pkg).content, 'c', 'read from the name\'s folder')
  t.alike([statusOf(pkg, 'c'), statusOf(pkg, 'other')], ['current', 'stale'], 'its status against a content')
})

test('the test reports: a name\'s folder\'s report, left out of a bundle\'s content; test-reports/README.md not', (t) => {
  t.ok(isReport('/test-reports/full/full.json') && isReport('/test-reports/full/full.md') && isReport('test-reports/build/build.json'), 'a name\'s report, as data and to read')
  t.absent(isReport('/test-reports/README.md') || isReport('/test-reports/full.json') || isReport('/test-reports/full/other.json') || isReport('/test/full/full.json'), 'the page, a report beside the folders, another file, another folder: not')
})

test('statusOf(folder, content, name): full by default, another name read through its third argument', (t) => {
  const pkg = join(root, 'by-name')
  put(pkg, REPORT, { content: 'c', ok: true })
  put(pkg, 'test-reports/build/build.json', { content: 'v', ok: false })
  t.alike([statusOf(pkg, 'c'), statusOf(pkg, 'c', 'full')], ['current', 'current'], 'full by default, and named')
  t.alike([statusOf(pkg, 'v', 'build'), statusOf(pkg, 'c', 'build')], ['failed', 'stale'], 'build: test-reports/build/build.json')
  t.is(statusOf(pkg, 'c', 'other'), 'none', 'a name with no report: none')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
