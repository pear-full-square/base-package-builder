// diff: package/diff, a package against its release bundle, file by file,
// no build (README.md beside it): the package's folder, its own files as a
// bundle holds them (bundle's packageFiles), against its bundle in the
// sources folder it was released into, named by its organisation's
// manifest (<release>/<org>/manifest.json); set aside what a bundle adds,
// the third-party code it reaches and their licences (bundle's
// thirdPartyOf), its addons (offloaded, not among its files), and the test
// reports (bundle's isReport).
import { readFileSync, existsSync, statSync } from 'bare-fs'
import { join, resolve, basename } from 'bare-path'
import Bundle from 'bare-bundle'
import { packageFiles, thirdPartyOf, isReport, orgOf } from '../bundle/index.js'
import { answered } from '../compare/index.js'

const USAGE = 'usage: diff <package folder> --release=<folder>'

// The boundary, checked once: the package folder a package, the release a
// folder named. -> the package's folder and name.
function boundary (folder, release) {
  if (typeof folder !== 'string' || typeof release !== 'string') throw new Error(USAGE)
  const at = resolve(folder)
  if (!existsSync(join(at, 'package.json')) || !statSync(join(at, 'package.json')).isFile()) throw new Error(`Refused: ${folder}, not a package.`)
  return { at, name: `${orgOf(at)}/${basename(at)}` }
}

// A package's manifest entry in a sources folder: null when not there.
function entryOf (folder, name) {
  const mf = join(folder, name.split('/')[0], 'manifest.json')
  return existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')).packages?.[name] ?? null : null
}

// The package's files against its bundle's, each a path from the
// package's top (/<path>), what a bundle adds and the test reports set
// aside: what the package adds, removes and changes against its release.
// -> { added, removed, changed }.
function differences (at, bundle) {
  const ours = new Set(packageFiles(at).map(p => `/${p}`).filter(k => !isReport(k)))
  const theirs = new Set(Object.keys(bundle.files).filter(k => !isReport(k) && !thirdPartyOf(k)))
  return {
    added: [...ours].filter(k => !theirs.has(k)).sort(),
    removed: [...theirs].filter(k => !ours.has(k)).sort(),
    changed: [...ours].filter(k => theirs.has(k) && Buffer.compare(readFileSync(join(at, k)), bundle.read(k)) !== 0).sort()
  }
}

export async function diff (exec, { args, flags }) {
  const [folder] = args
  const { release } = flags
  const { at, name } = await exec.step('read', `Read ${folder}.`, () => boundary(folder, release))
  const entry = await exec.step('entry', e => `Its release ${e ? 'found' : 'not found'}.`, () => entryOf(release, name))
  if (!entry) return answered(exec, 'notReleased', `Not released: ${name} is not in ${release}.`)
  const d = await exec.step('compare', d => `${d.added.length} added, ${d.removed.length} removed, ${d.changed.length} changed.`, () => differences(at, Bundle.from(readFileSync(join(release, entry.file)))))
  const lines = [...d.added.map(k => `Added: ${k}`), ...d.removed.map(k => `Removed: ${k}`), ...d.changed.map(k => `Changed: ${k}`)]
  if (!lines.length) return answered(exec, 'same', `Same: ${name} is its release, file by file, its test reports aside.`)
  return answered(exec, 'differs', [`Differs: ${name} against its release, file by file, its test reports aside.`, ...lines].join('\n'))
}
