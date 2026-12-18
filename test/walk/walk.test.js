// lib/walk.js: every file under a folder, on a folder written here in a
// stand-in root (stand-in.js): a file, an executable, a link, a nested
// folder, one left out by a skip. Removed after.
import test, { hook } from 'brittle'
import { rmSync, symlinkSync, chmodSync } from 'bare-fs'
import { join } from 'bare-path'
import { walk } from '../../lib/walk.js'
import { standIn, put } from '../stand-in.js'

const { root } = standIn('walk-')
const dir = join(root, 'folder')
put(dir, 'b.txt', 'two\n')
put(dir, 'a/run.sh', 'echo\n')
chmodSync(join(dir, 'a', 'run.sh'), 0o755)
put(dir, 'skipped/x.txt', 'left out\n')
symlinkSync('b.txt', join(dir, 'link'))

test('walk: every file, sorted, each its kind: a link its target, a file its exec bit and size', (t) => {
  t.alike(walk(dir), [
    { path: 'a/run.sh', exec: true, size: 5 },
    { path: 'b.txt', exec: false, size: 4 },
    { path: 'link', link: 'b.txt' },
    { path: 'skipped/x.txt', exec: false, size: 9 }
  ])
})

test('walk: a skip leaves out a path and all below it; a folder not there, nothing', (t) => {
  t.alike(walk(dir, { skip: (r, base) => base === 'skipped' || r === 'b.txt' }).map(f => f.path), ['a/run.sh', 'link'], 'by its base name, by its path')
  t.alike(walk(join(root, 'none')), [], 'not there: none')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
