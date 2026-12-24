// base-push: bundle/base-push, a push request of a package's changes to its
// direct base, from its bundle (README.md beside it; lib/generic.js;
// lib/bundle-base.js, its boundary): the base folders the release carries
// written into the base's copy as they are, a page's ## See also the
// base's, a file a line; a base folder it does not carry left as it is, the
// subfolders the package declares owned kept on both sides. Straight only:
// no merge, no conflict; nothing committed. A dry run: what it would write,
// said, nothing written.
import { filesOf, changes, writeChanges } from '../../lib/generic.js'
import { bundleAndBase } from '../../lib/bundle-base.js'
import { answered } from '../compare/index.js'

const USAGE = 'usage: base-push <bundle> --base=<folder>'

export async function basePush (exec, { args, flags }) {
  const [file] = args
  const { base } = flags
  const dry = flags['dry-run'] === true
  const { pj, files } = await exec.step('read', `Read ${file} and ${base}.`, () => bundleAndBase(file, base, USAGE))
  const d = await exec.step('compare', d => `${d.added.length} added, ${d.removed.length} removed, ${d.changed.length} changed.`, () => changes(files, filesOf(base), pj.owns))
  const lines = [...d.added.map(p => `Added: ${p}`), ...d.changed.map(p => `Changed: ${p}`), ...d.removed.map(p => `Removed: ${p}`)]
  if (!lines.length) return answered(exec, 'same', `Same: nothing to write, the base folders ${file} carries are ${base}'s.`)
  const counted = `${lines.length} ${lines.length === 1 ? 'file' : 'files'}`
  if (dry) return answered(exec, 'dryRun', [`Dry run: ${counted} to write into ${base}, from ${file}, nothing written.`, ...lines].join('\n'))
  await exec.step('write', `Wrote ${counted} into ${base}.`, () => writeChanges(base, files, d))
  return answered(exec, 'written', [`Written: ${counted} into ${base}, from ${file}, nothing committed.`, ...lines].join('\n'))
}
