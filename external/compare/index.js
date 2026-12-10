// compare: bundle/compare, two bundles compared file by file (README.md
// beside it). differences(a, b), what the second adds, removes and changes
// against the first, and said(d), the same in lines, shared with diff.
import { readFileSync } from 'bare-fs'
import Bundle from 'bare-bundle'
import { isReport } from '../../package-bundle.js'

// A bundle's addons: what its resolutions name, each platform's, sorted.
const addonsOf = b => [...new Set(Object.values(b.resolutions).flatMap(m => Object.values(m || {})).flatMap(v => v?.addon ? Object.values(v.addon) : []))].sort()

// What the second bundle adds, removes and changes against the first (its
// test reports left out), whether their resolutions and their addons
// differ: { added, removed, changed, resolutions, addons }.
export function differences (a, b) {
  const keys = x => Object.keys(x.files).filter(k => !isReport(k))
  const ka = new Set(keys(a))
  const kb = new Set(keys(b))
  return {
    added: [...kb].filter(k => !ka.has(k)).sort(),
    removed: [...ka].filter(k => !kb.has(k)).sort(),
    changed: [...kb].filter(k => ka.has(k) && Buffer.compare(a.read(k), b.read(k)) !== 0).sort(),
    resolutions: JSON.stringify(a.resolutions) !== JSON.stringify(b.resolutions),
    addons: JSON.stringify(addonsOf(a)) !== JSON.stringify(addonsOf(b))
  }
}

// Whether two bundles differ, by their differences.
export const differ = d => d.added.length > 0 || d.removed.length > 0 || d.changed.length > 0 || d.resolutions || d.addons

// The differences said, a fact a line: each file added, removed, changed;
// the resolutions, the addons.
export const said = d => [
  ...d.added.map(k => `Added: ${k}`),
  ...d.removed.map(k => `Removed: ${k}`),
  ...d.changed.map(k => `Changed: ${k}`),
  `The resolutions ${d.resolutions ? 'differ' : 'are the same'}.`,
  `The addons ${d.addons ? 'differ' : 'are the same'}.`
]

export async function compare (exec, { args }) {
  const [first, second] = args
  if (!first || !second) throw new Error('usage: compare <bundle> <bundle>')
  const [a, b] = await exec.step('read', `Read ${first} and ${second}.`, () => [first, second].map(f => Bundle.from(readFileSync(f))))
  const d = await exec.step('compare', d => `${d.added.length} added, ${d.removed.length} removed, ${d.changed.length} changed.`, () => differences(a, b))
  if (!differ(d)) return answered(exec, 'same', `Same: ${second} holds what ${first} holds, its test reports aside.`)
  return answered(exec, 'differs', [`Differs: ${second} against ${first}, its test reports aside.`, ...said(d)].join('\n'))
}

// The answer, its first line logged at info: the meaning of what it did.
export function answered (exec, event, message) {
  exec.log('info', event, message.split('\n')[0])
  return message
}
