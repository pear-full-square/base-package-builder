// The test reports' place (lib/report.js, package-bundle.js's isReport): a
// folder a set, test-reports/<set>/, its report as data and to read; a
// stand-in package's report read from there, in a stand-in root
// (stand-in.js). Removed after.
import test, { hook } from 'brittle'
import { rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { REPORT, READABLE, reportOf, statusOf, isReport } from '../../index.js'
import { standIn, put } from '../stand-in.js'

const { root } = standIn('report-')

test('a folder a set: the full set\'s report in test-reports/full/, as data and to read', (t) => {
  t.is(REPORT, join('test-reports', 'full', 'full.json'), 'as data: full/full.json')
  t.is(READABLE, join('test-reports', 'full', 'full.md'), 'to read: full/full.md')
  const pkg = join(root, 'pkg')
  put(pkg, 'test-reports/full.json', { content: 'old', ok: true })
  t.is(statusOf(pkg, 'old'), 'none', 'a report beside the folders: not read')
  put(pkg, REPORT, { content: 'c', ok: true })
  t.is(reportOf(pkg).content, 'c', 'read from the set\'s folder')
  t.alike([statusOf(pkg, 'c'), statusOf(pkg, 'other')], ['current', 'stale'], 'its status against a content')
})

test('the test reports: a set\'s folder\'s report, left out of a bundle\'s content; test-reports/README.md not', (t) => {
  t.ok(isReport('/test-reports/full/full.json') && isReport('/test-reports/full/full.md') && isReport('test-reports/validate/validate.json'), 'a set\'s report, as data and to read')
  t.absent(isReport('/test-reports/README.md') || isReport('/test-reports/full.json') || isReport('/test-reports/full/other.json') || isReport('/test/full/full.json'), 'the page, a report beside the folders, another file, another folder: not')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
