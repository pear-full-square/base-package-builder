// A package's bundle and its base's repository, the boundary of base-diff
// and base-push (external/base-diff/README.md, external/base-push/README.md,
// "Boundary"), checked once.
//   bundleAndBase(file, base, usage)  the bundle a package's bundle, its
//                          package.json read; the base a folder holding the
//                          repository its base names (lib/generic.js,
//                          holdsBase); refused otherwise, usage thrown where
//                          either is not given. -> { pj, files }, files the
//                          bundle's { <path>: bytes }, a path from its top
import { readFileSync, existsSync, statSync } from 'bare-fs'
import Bundle from 'bare-bundle'
import { holdsBase } from './generic.js'

// A bundle's package.json, null where it is not a bundle with one that reads.
function packageOf (file) {
  try {
    const b = Bundle.from(readFileSync(file))
    return { b, pj: JSON.parse(b.read('/package.json').toString()) }
  } catch { return null } // catch: not a file, not a bundle, or a package.json that does not read: refused by the caller
}

export function bundleAndBase (file, base, usage) {
  if (typeof file !== 'string' || typeof base !== 'string') throw new Error(usage)
  const read = packageOf(file)
  if (!read) throw new Error(`Refused: ${file}, not a package's bundle.`)
  const { b, pj } = read
  if (!existsSync(base) || !statSync(base).isDirectory() || !holdsBase(pj, base)) throw new Error(`Refused: ${base}, not a folder holding ${pj.base ?? 'a base: the bundle names none'}.`)
  return { pj, files: Object.fromEntries(Object.keys(b.files).map(k => [k.slice(1), b.read(k)])) }
}
