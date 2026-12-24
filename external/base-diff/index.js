// base-diff: bundle/base-diff, a package's bundle against its base's
// repository, by the base folders (README.md beside it; lib/generic.js;
// lib/bundle-base.js, its boundary): the base folders the release carries,
// a line a file added, removed or changed, a page's ## See also set aside;
// each base folder the package's owned folder hides, where the two differ.
// It writes nothing, a dry run the same.
import { filesOf, changes, hidden } from '../../lib/generic.js'
import { bundleAndBase } from '../../lib/bundle-base.js'
import { answered } from '../compare/index.js'

const USAGE = 'usage: base-diff <bundle> --base=<folder>'

export async function baseDiff (exec, { args, flags }) {
  const [file] = args
  const { base } = flags
  const { pj, files } = await exec.step('read', `Read ${file} and ${base}.`, () => bundleAndBase(file, base, USAGE))
  const theirs = filesOf(base)
  const d = await exec.step('compare', d => `${d.added.length} added, ${d.removed.length} removed, ${d.changed.length} changed.`, () => changes(files, theirs, pj.owns))
  const merges = hidden(files, theirs, pj.owns).map(f => `A merge may be in play: ${f}/, the package's own hiding ${pj.base}'s.`)
  const lines = [...d.added.map(p => `Added: ${p}`), ...d.removed.map(p => `Removed: ${p}`), ...d.changed.map(p => `Changed: ${p}`)]
  if (!lines.length) return answered(exec, 'same', [`Same: the base folders ${file} carries are ${base}'s.`, ...merges].join('\n'))
  return answered(exec, 'differs', [`Differs: the base folders ${file} carries against ${base}.`, ...lines, ...merges].join('\n'))
}
