// internal/page, on texts and on a stand-in package in a scratch folder.
// Removed after.
import test, { hook } from 'brittle'
import { mkdtempSync, rmSync } from 'bare-fs'
import { join } from 'bare-path'
import os from 'bare-os'
import { PAGE, pagesOf, isPage, hidden, linesOf, oneLinerOf, lineOf, targetOf } from '../../internal/page/index.js'
import { put } from '../stand-in.js'

const top = mkdtempSync(join(os.tmpdir(), 'page-'))
// The lines in code, `#` each, the others `.`.
const code = (...lines) => { const read = linesOf(lines.join('\n')); return read.map(l => l.code ? '#' : '.').join('') }

test('a code block: its fences of backticks or tildes, closed by the same mark, at least as long, alone; a shorter or another mark in it, no close; a fence and its text on one line, none; not closed, to the page\'s end', (t) => {
  t.alike(linesOf('a\n```js\nb\n```\nc'), [{ line: 'a', code: false }, { line: '```js', code: true }, { line: 'b', code: true }, { line: '```', code: true }, { line: 'c', code: false }], 'each line, its fences in code')
  t.is(code('~~~', 'a', '~~~', 'b'), '###.', 'tildes')
  t.is(code('```', 'a', '`````', 'b'), '###.', 'closed by a longer one')
  t.is(code('````', '```', 'a', '```', '````', 'b'), '#####.', 'a shorter one in it')
  t.is(code('```', '~~~', '```', 'b'), '###.', 'another mark in it')
  t.is(code('```', '```js', 'a', '```', 'b'), '####.', 'text after it: no close')
  t.is(code('```bare main.js```', 'a'), '..', 'a fence and its text on one line')
  t.is(code('~~~ a ~~~', 'b'), '..', 'the same, tildes')
  t.is(code('``', 'a'), '..', 'two: no fence')
  t.is(code('- a', '  ```', '  b', '  ```', 'c'), '.###.', 'indented, in a list')
  t.is(code('a', '```', 'b', ''), '.###', 'not closed')
})

test('a page with CRLF line ends: its code blocks and its one-liner read as another\'s', (t) => {
  t.is(code('```js\r', 'a\r', '```\r', 'b\r'), '###.', 'backticks')
  t.is(code('~~~~\r', '~~~\r', '~~~~\r', 'b\r'), '###.', 'tildes, a shorter one in it')
  t.is(code('```bare main.js```\r', 'a\r'), '..', 'a fence and its text on one line')
  t.is(oneLinerOf('# p\r\n\r\nOne,\r\ntwo.\r\n\r\nMore.\r\n'), 'One, two.', 'its one-liner')
  t.is(oneLinerOf('# p\r\n\r\n```\r\nx\r\n```\r\n'), null, 'a code block first: none')
})

test('a one-liner: the first paragraph after the title, in one line, ended by a code block; a heading, a code block or nothing there, null', (t) => {
  t.is(oneLinerOf('# p\n\nOne,\n  two.\n\nMore.\n'), 'One, two.', 'in one line')
  t.is(oneLinerOf('# p\n\nRun:\n```\nx\n```\n'), 'Run:', 'ended by a code block')
  t.is(oneLinerOf('# p\n\n## Usage\n\nText.\n'), null, 'a heading')
  t.is(oneLinerOf('# p\n\n~~~\nx\n~~~\n'), null, 'a code block')
  t.is(oneLinerOf('# p\n'), null, 'nothing')
})

test('a package\'s pages: sorted, those under modules/, hidden folders and node_modules/ apart', (t) => {
  for (const p of ['b/README.md', 'README.md', 'a/deep/README.md', 'a/notes.md', 'modules/README.md', 'modules/o/m/README.md', '.git/README.md', 'a/node_modules/x/README.md']) put(top, p, '# p\n')
  t.alike(pagesOf(top), ['README.md', 'a/deep/README.md', 'b/README.md'], 'relative paths')
  t.ok(isPage(PAGE) && isPage(`a/${PAGE}`), 'a folder\'s README.md: a page')
  t.absent(isPage('a/notes.md') || isPage('a/MYREADME.md'), 'another file: not')
  t.ok(hidden('.git') && hidden('node_modules') && !hidden('a'), 'the folders left out')
})

test('a link: its line, with and without a one-liner; the page it leads to', (t) => {
  t.is(lineOf({ name: 'a', to: '../a/', oneLiner: 'How.' }), '- [a](../a/): How.')
  t.is(lineOf({ name: 'a', to: '../a/', oneLiner: null }), '- [a](../a/)')
  t.is(targetOf('b/README.md', '../a/'), 'a/README.md', 'a folder\'s page')
  t.is(targetOf('README.md', 'a/notes.md'), 'a/notes.md', 'a file')
})

hook('the scratch folder removed', () => { rmSync(top, { recursive: true, force: true }) })
