// What a pre-release loads (README.md, "Module imports"): this module's
// working copy in a stand-in root whose base-package-builder-test, found by
// name, is an earlier release, without internal/agent/; package-test.js run
// there as a program. Removed after.
import test, { hook } from 'brittle'
import { mkdtempSync, mkdirSync, readdirSync, symlinkSync, rmSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import os from 'bare-os'
import { spawnSync } from 'bare-subprocess'
import { copy } from '../../lib/copy.js'
import { put, nodeModules } from '../stand-in.js'

const root = mkdtempSync(join(os.tmpdir(), 'see-also-load-'))
const RELEASED = 'base-package-builder-test'
const working = join(root, 'pear-full-square', 'base-package-builder')
copy(join(dirname(fileURLToPath(import.meta.url)), '..', '..'), working, { skip: r => r === 'test' })
mkdirSync(join(root, 'node_modules'))
for (const n of readdirSync(nodeModules())) if (n !== RELEASED && n !== 'base-package-builder') symlinkSync(join(nodeModules(), n), join(root, 'node_modules', n))
put(root, `node_modules/${RELEASED}/package.json`, { name: RELEASED, type: 'module', main: 'index.js' })
put(root, `node_modules/${RELEASED}/index.js`, 'export {}\n')
const bare = (...args) => { const r = spawnSync(os.execPath(), args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }); return { code: r.status, err: r.stderr.toString() } }

test('package-test.js over a released test module: it loads where the test module has no internal/agent/; external/see-also/ does not', (t) => {
  const r = bare(join(working, 'package-test.js'))
  t.is(r.code, 2, 'loaded and run: no package folder given, refused')
  t.ok(r.err.startsWith('usage: '), `its own refusal: ${r.err.trim()}`)
  put(root, 'action.js', 'import \'./pear-full-square/base-package-builder/external/see-also/index.js\'\n')
  const action = bare(join(root, 'action.js'))
  t.not(action.code, 0, 'the action over the same: does not load')
  t.ok(action.err.includes('agentOf'), 'what the released module does not export, named')
})

hook('the stand-in root removed', () => { rmSync(root, { recursive: true, force: true }) })
