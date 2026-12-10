// diff: bundle/diff, a package's build against its release (README.md
// beside it): each folder a sources folder, its <org>/manifest.json read.
import { readFileSync, existsSync } from 'bare-fs'
import { join } from 'bare-path'
import Bundle from 'bare-bundle'
import { differences, said, answered } from '../compare/index.js'

// A package's manifest entry in a sources folder: null when not there.
function entryOf (folder, name) {
  const mf = join(folder, name.split('/')[0], 'manifest.json')
  return existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')).packages?.[name] ?? null : null
}
const bundleOf = (folder, entry) => Bundle.from(readFileSync(join(folder, entry.file)))

export async function diff (exec, { args, flags }) {
  const [name] = args
  const { build, release } = flags
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(name ?? '') || typeof build !== 'string' || typeof release !== 'string') throw new Error('usage: diff <org>/<package> --build=<folder> --release=<folder>')
  const [built, released] = await exec.step('entries', ([b, r]) => `Its build ${b ? 'found' : 'not found'}, its release ${r ? 'found' : 'not found'}.`, () => [entryOf(build, name), entryOf(release, name)])
  if (!built) return answered(exec, 'not-built', `Not built: ${name} is not in ${build}.`)
  if (!released) return answered(exec, 'new', `New: ${name} is built, not released in ${release}.`)
  if (built.content === released.content) return answered(exec, 'same', `Same: ${name} as built is its release, its test reports aside.`)
  const d = await exec.step('compare', d => `${d.added.length} added, ${d.removed.length} removed, ${d.changed.length} changed.`, () => differences(bundleOf(release, released), bundleOf(build, built)))
  // its addons: the manifest entries'
  d.addons = JSON.stringify([...released.addons].sort()) !== JSON.stringify([...built.addons].sort())
  return answered(exec, 'differs', [`Differs: ${name} as built against its release, its test reports aside.`, ...said(d)].join('\n'))
}
