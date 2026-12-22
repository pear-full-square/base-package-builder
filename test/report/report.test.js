// The test reports' place (lib/report.js, package-bundle.js's isReport): a
// folder a set, test-reports/<set>/, its report as data and to read; a
// stand-in package's report read from there, by set, in a stand-in root
// (stand-in.js); render's text, its footer and its Content row by content.
// Removed after.
import test, { hook } from 'brittle'
import { rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { REPORT, READABLE, reportOf, statusOf, isReport, render } from '../../index.js'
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

// A report of a set, passed: with content (the pre-release's), or without
// (a development run's).
const reportFor = (set, content) => ({ package: 'org/pkg', ...(content ? { content } : {}), bare: 'v1.0.0', date: '2026-01-01T00:00:00.000Z', set, ok: true, units: [{ unit: `bundle/test ${set}`, ok: true, tests: { passed: 1, total: 1 }, asserts: { passed: 1, total: 1 }, failures: [] }] })
const footer = text => text.split('\n').filter(Boolean).at(-1)

test('render\'s footer read from content: with it the pre-release\'s, naming <set>.json; without it a development run\'s', (t) => {
  const released = footer(render(reportFor('validate', 'c')))
  t.ok(released.includes('validate.json'), 'with content: it names validate.json')
  t.ok(released.includes('pre-release'), 'with content: the pre-release wrote it')
  const developed = footer(render(reportFor('validate')))
  t.ok(developed.includes('validate.json'), 'without content: it names validate.json')
  t.ok(developed.includes('development run'), 'without content: a development run wrote it')
  t.absent(developed.includes('pre-release'), 'without content: not the pre-release\'s')
})

test('render without content: no Content row', (t) => {
  t.ok(render(reportFor('full', 'c')).includes('| Content | `c` |'), 'with content: its row')
  t.absent(render(reportFor('full')).includes('| Content |'), 'without content: none')
})

test('statusOf(folder, content, set): full by default, another set read through its third argument', (t) => {
  const pkg = join(root, 'by-set')
  put(pkg, REPORT, { content: 'c', ok: true })
  put(pkg, 'test-reports/validate/validate.json', { content: 'v', ok: false })
  t.alike([statusOf(pkg, 'c'), statusOf(pkg, 'c', 'full')], ['current', 'current'], 'full by default, and named')
  t.alike([statusOf(pkg, 'v', 'validate'), statusOf(pkg, 'c', 'validate')], ['failed', 'stale'], 'validate: test-reports/validate/validate.json')
  t.is(statusOf(pkg, 'c', 'other'), 'none', 'a set with no report: none')
})

hook('the stand-ins removed', () => { rmSync(root, { recursive: true, force: true }) })
