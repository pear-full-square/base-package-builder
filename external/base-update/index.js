// base-update: package/base-update, a package brought up to its base, from
// sources (README.md beside it; lib/generic.js): the base folders, each
// file written into the package where it differs from the base's
// repository, the subfolders the package declares owned kept, a page's
// ## See also the package's; the base's repository whole, a base folder it
// no longer has removed. What differs is the package's to build and test. A
// dry run: what it would write, said, nothing written.
import { readFileSync, existsSync, statSync } from 'bare-fs'
import { join } from 'bare-path'
import { holdsBase, filesOf, changes, writeChanges } from '../../lib/generic.js'
import { answered } from '../compare/index.js'

const USAGE = 'usage: base-update <package folder> --base=<folder>'

// The boundary, checked once: the package folder a package naming a base,
// the base a folder holding that repository. -> its package.json.
function boundary (folder, base) {
  if (typeof folder !== 'string' || typeof base !== 'string') throw new Error(USAGE)
  let pj = null
  // catch: no package.json that reads: refused below
  try { pj = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) } catch { pj = null }
  if (!pj?.base) throw new Error(`Refused: ${folder}, not a package naming its base.`)
  if (!existsSync(base) || !statSync(base).isDirectory() || !holdsBase(pj, base)) throw new Error(`Refused: ${base}, not a folder holding ${pj.base}.`)
  return pj
}

export async function baseUpdate (exec, { args, flags }) {
  const [folder] = args
  const { base } = flags
  const dry = flags['dry-run'] === true
  const pj = await exec.step('read', `Read ${folder} and ${base}.`, () => boundary(folder, base))
  const theirs = filesOf(base)
  const d = await exec.step('compare', d => `${d.added.length} added, ${d.removed.length} removed, ${d.changed.length} changed.`, () => changes(theirs, filesOf(folder), pj.owns, true))
  const lines = [...d.added.map(p => `Added: ${p}`), ...d.changed.map(p => `Changed: ${p}`), ...d.removed.map(p => `Removed: ${p}`)]
  if (!lines.length) return answered(exec, 'same', `Same: the base folders of ${folder} are ${base}'s.`)
  const counted = `${lines.length} ${lines.length === 1 ? 'file' : 'files'}`
  if (dry) return answered(exec, 'dryRun', [`Dry run: differs, ${counted} to write into ${folder}, from ${base}, nothing written.`, ...lines].join('\n'))
  await exec.step('write', `Wrote ${counted} into ${folder}.`, () => writeChanges(folder, theirs, d))
  return answered(exec, 'differs', [`Differs: ${counted} written into ${folder}, from ${base}.`, ...lines].join('\n'))
}
