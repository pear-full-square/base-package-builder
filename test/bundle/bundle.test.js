// external/bundle, package/bundle: a stand-in package in a stand-in root
// (stand-in.js), assembled by package/assemble, bundled into a sources
// folder of its own through the handler with a stand-in exec, the running
// platform its host: its answer and steps, its bundle and its manifest
// entry; a dry run; its boundary, its mapping refused. Removed after.
import test, { hook } from 'brittle'
import { readFileSync, rmSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import Bundle from 'bare-bundle'
import { assemble, bundle } from '../../index.js'
import { standIn, put, platform, standInExec, withDispatcher } from '../stand-in.js'

const { root } = standIn('bundle-')
const pkg = join(root, 'haiccing', 'stand-in')
const out = join(root, 'out')
put(pkg, 'package.json', { name: 'stand-in', type: 'module', modules: [] })
withDispatcher(pkg)
put(pkg, 'notes.md', 'a file of its own\n')
await assemble(standInExec(), { protocol: 'package', action: 'assemble', uri: ['.'], args: [pkg], flags: { root } })
const form = (args, flags) => ({ protocol: 'package', action: 'bundle', uri: ['.'], args, flags })

test('bundled: the outcome first, its content and addons; its steps; its bundle and its manifest entry', async (t) => {
  const exec = standInExec()
  const said = (await bundle(exec, form([pkg], { root, out, hosts: platform }))).split('\n')
  t.is(said[0], `Bundled: ${pkg} into ${join(out, 'haiccing', 'stand-in.bundle')}.`, 'the outcome first')
  const entry = JSON.parse(readFileSync(join(out, 'haiccing', 'manifest.json'), 'utf8')).packages['haiccing/stand-in']
  t.is(said[1], `Content: ${entry.content}.`, 'its content, the manifest entry\'s')
  t.ok(/^Addons: \d+ addons?\.$/.test(said[2]), 'its addons counted')
  t.alike(exec.entries.map(e => [e.level, e.event]), [['verbose', 'read'], ['verbose', 'bundle'], ['info', 'bundled']], 'its steps, its outcome at info')
  const b = Bundle.from(readFileSync(join(out, entry.file)))
  t.is(b.main, '/main.js', 'its main, main.js')
  t.is(b.read('/notes.md').toString(), 'a file of its own\n', 'a file of its own, in it')
})

test('another organisation: its bundle and manifest entry there', async (t) => {
  await bundle(standInExec(), form([pkg], { root, out, org: 'another', hosts: platform }))
  t.ok(existsSync(join(out, 'another', 'stand-in.bundle')), 'its bundle')
  t.ok(JSON.parse(readFileSync(join(out, 'another', 'manifest.json'), 'utf8')).packages['another/stand-in'], 'its manifest entry')
})

test('a dry run: what it would write, said, nothing written', async (t) => {
  const dry = join(root, 'dry-out')
  t.is(await bundle(standInExec(), form([pkg], { root, out: dry, 'dry-run': true })), `Dry run: haiccing/stand-in.bundle, its addons and its manifest entry to write into ${dry}, nothing written.`, 'said')
  t.absent(existsSync(dry), 'nothing written')
})

test('its boundary: not a package, not a root, not given, refused; its mapping refused, thrown, nothing written', async (t) => {
  await t.exception(() => bundle(standInExec(), form([join(root, 'none')], { root, out })), /Refused: .*none, not a package\./, 'not a package')
  await t.exception(() => bundle(standInExec(), form([pkg], { root: join(root, 'none'), out })), /Refused: .*none, not a root\./, 'not a root')
  await t.exception(() => bundle(standInExec(), form([], { root, out })), /usage: bundle <package folder>/, 'no package folder')
  const bad = join(root, 'haiccing', 'bad')
  put(bad, 'package.json', { type: 'module', modules: [] })
  put(bad, 'handlers/mapping/mapping.json', { 'x/y': {} })
  const refused = join(root, 'refused-out')
  await t.exception(() => bundle(standInExec(), form([bad], { root, out: refused })), /the handler mapping refused: handlers\/mapping\/mapping\.json, x\/y: no protocol/, 'its mapping refused')
  t.absent(existsSync(refused) || existsSync(join(bad, 'main.js')), 'nothing written')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
