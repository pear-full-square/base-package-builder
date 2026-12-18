// The pre-release report's reading of a test run (lib/dispatcher.js,
// summary, generated into every package's main.js): the dispatcher written
// into a stand-in package (its package.json a module's, its
// modules/node_modules a link to the one the tests resolve from:
// stand-in.js), its main.js imported. Removed after.
import test, { hook } from 'brittle'
import { mkdirSync, mkdtempSync, symlinkSync, rmSync, writeFileSync } from 'bare-fs'
import { join } from 'bare-path'
import { pathToFileURL } from 'bare-url'
import os from 'bare-os'
import { writeDispatcher } from '../../index.js'
import { nodeModules } from '../stand-in.js'

const top = mkdtempSync(join(os.tmpdir(), 'summary-'))
writeFileSync(join(top, 'package.json'), JSON.stringify({ type: 'module' }) + '\n')
mkdirSync(join(top, 'modules'), { recursive: true })
symlinkSync(nodeModules(), join(top, 'modules', 'node_modules'))
writeDispatcher(top)
const { summary, failureLine } = await import(pathToFileURL(join(top, 'main.js')).href)

const run = (...lines) => `TAP version 13\n\n${lines.join('\n')}\n`

test('summary: each failure a record, its test and its failed asserts with their actual and expected', (t) => {
  const s = summary(run(
    '# first', '    ok 1 - fine', 'ok 1 - first # time = 3ms', '',
    '# the boot: run again', '    ok 1 - a',
    '    not ok 2 - its runtime started', '      ---', '      actual: 0', '      expected: 1', '      operator: is', '      ...',
    '    not ok 3 - its lines: as they were; nothing committed', '      ---', '      actual:', '        - The sources', '        - The work folder', '      expected:', '        - The work folder', '      operator: alike', '      source: |', '        expected: not this one', '      ...',
    '    not ok 4 - its page # with a hash', '      ---', '      actual: |', '        line one', '        line two', '      expected: x', '      ...',
    'not ok 2 - the boot: run again # time = 9ms', '', '1..2', '# tests = 1/2 pass', '# asserts = 2/5 pass'))
  t.alike([s.tests, s.asserts], [{ passed: 1, total: 2 }, { passed: 2, total: 5 }], 'the counts')
  t.alike(s.failures, [{ test: 'the boot: run again', asserts: [
    { message: 'its runtime started', actual: '0', expected: '1' },
    { message: 'its lines: as they were; nothing committed', actual: '- The sources - The work folder', expected: '- The work folder' },
    { message: 'its page # with a hash', actual: 'line one line two', expected: 'x' }
  ] }], 'the test apart from its asserts, whatever their words; a value on the line, on the lines below, a text block; a key inside a value not taken')
  t.is(failureLine(s.failures[0]), 'the boot: run again | its runtime started (actual 0, expected 1) | its lines: as they were; nothing committed (actual - The sources - The work folder, expected - The work folder) | its page # with a hash (actual line one line two, expected x)', 'in a line')
})

test('summary: a test that died keeps its failed asserts; a passing test carries none on; a failed test with none of its own', (t) => {
  const s = summary(run(
    '# dies', '    not ok 1 - before it died', '      ---', '      actual: 1', '      expected: 2', '      ...',
    '# next', '    ok 1 - fine', 'ok 1 - next',
    '# fails', 'not ok 2 - fails', '# tests = 1/3 pass'))
  t.alike(s.failures, [
    { test: 'dies', asserts: [{ message: 'before it died', actual: '1', expected: '2' }], died: true },
    { test: 'fails', asserts: [] }
  ], 'died: said, its asserts kept, not given to the next test; a failure with no assert of its own: its name')
  t.alike(summary(run('# a', '    ok 1 - x', 'ok 1 - a', '1..1', '# tests = 1/1 pass', '# asserts = 1/1 pass')).failures, [], 'all passed: none')
})

hook('the stand-in removed', () => { rmSync(top, { recursive: true, force: true }) })
