// lib/layers.js: the two layers as a root gives them, on stand-in roots
// (stand-in.js): its modules (its workspaces, one not there; a modules/
// folder's), the copy
// filters, and its platforms (its package.json's assemble.platforms;
// base-engineering-platform's where it has none). Removed after.
import test, { hook } from 'brittle'
import { rmSync } from 'bare-fs'
import { join } from 'bare-path'
import { PLATFORMS } from 'base-engineering-platform'
import { modulesOf, modulesIn, skipModule, skipThirdParty, platformsOf } from '../lib/layers.js'
import { standIn, put } from './stand-in.js'

const { root } = standIn('layers-')
put(root, 'package.json', { workspaces: ['an-org/named', 'an-org/unnamed', 'an-org/gone'], assemble: { omit: ['x'], platforms: ['os-a', 'os-b'] } })
put(root, 'an-org/named/package.json', { name: 'by-name' })
put(root, 'an-org/unnamed/package.json', {})
const m = join(root, 'modules')
put(m, 'an-org/amod/package.json', { name: 'amod' })
put(m, 'an-org/bare/package.json', {})
put(m, 'an-org/none/index.js', '')
put(m, 'node_modules/dep/package.json', { name: 'dep' })
const fallback = join(root, 'fallback')
put(fallback, 'package.json', { workspaces: [], assemble: { omit: ['x'] } })

test('modulesOf: the root\'s workspaces with a package.json, by the name they are imported by, else their folder\'s', (t) => {
  const modules = modulesOf(root)
  t.alike([...modules.keys()], ['by-name', 'unnamed'])
  t.alike(modules.get('by-name'), { path: 'an-org/named', dir: join(root, 'an-org', 'named') })
  t.is(modulesOf(fallback).size, 0, 'no workspaces: none')
})

test('modulesIn: the <org>/<module> folders with a package.json, by name, else their folder\'s; node_modules/ not among them', (t) => {
  const modules = modulesIn(m)
  t.alike([...modules.keys()].sort(), ['amod', 'bare'])
  t.alike(modules.get('amod'), { path: 'an-org/amod', dir: join(m, 'an-org', 'amod') })
  t.is(modulesIn(join(root, 'none')).size, 0, 'no modules/: none')
})

test('skipModule: its git store and node_modules/ anywhere; a record/ and a log at its top only', (t) => {
  for (const [r, base] of [['.git', '.git'], ['node_modules', 'node_modules'], ['lib/node_modules', 'node_modules'], ['record', 'record'], ['log', 'log']]) t.ok(skipModule(r, base), `${r}: left out`)
  for (const [r, base] of [['lib/record', 'record'], ['lib/log', 'log'], ['index.js', 'index.js'], ['records', 'records']]) t.absent(skipModule(r, base), `${r}: kept`)
})

test('skipThirdParty: its tests and .bin left out, the prebuilds of the platforms given only', (t) => {
  const skip = skipThirdParty(['os-a'])
  for (const [r, base] of [['test', 'test'], ['lib/test', 'test'], ['.bin', '.bin'], ['prebuilds/os-b', 'os-b']]) t.ok(skip(r, base), `${r}: left out`)
  for (const [r, base] of [['prebuilds/os-a', 'os-a'], ['prebuilds', 'prebuilds'], ['os-b', 'os-b'], ['index.js', 'index.js']]) t.absent(skip(r, base), `${r}: kept`)
})

test('platformsOf: the root\'s assemble.platforms; where it has none, base-engineering-platform\'s', (t) => {
  t.alike(platformsOf(root), ['os-a', 'os-b'], 'the root\'s')
  t.alike(platformsOf(fallback), PLATFORMS, 'none in its assemble: the module\'s')
})

hook('removed', () => rmSync(root, { recursive: true, force: true }))
