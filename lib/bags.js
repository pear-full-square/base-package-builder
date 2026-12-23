// A package's bags' index (lib/README.md; the package's test/README.md,
// "Layout"): test/bags.json, written by package/assemble, every bag's name
// and its folders across the families, test/run-bag's lookup:
//   { "<name>": ["<family>/atomic/<name>", "<family>/composite/<name>"...] }
// paths under test/; a bag a folder in test/<family>/atomic/ or
// test/<family>/composite/, what else is there not a bag. Names and paths
// sorted, so a second run writes it byte for byte the same; never edited
// by hand.
//   bagsOf(folder) -> the index
//   writeBags(folder) -> its path, written
import { readdirSync, statSync, existsSync, writeFileSync, mkdirSync } from 'bare-fs'
import { join } from 'bare-path'

export const BAGS = 'test/bags.json'
const KINDS = ['atomic', 'composite']

// The folders in a folder, by name, sorted; none where it is not there.
const folders = dir => existsSync(dir) ? readdirSync(dir).filter(n => statSync(join(dir, n)).isDirectory()).sort() : []

export function bagsOf (folder) {
  const test = join(folder, 'test')
  const index = {}
  for (const family of folders(test)) {
    for (const kind of KINDS) {
      for (const name of folders(join(test, family, kind))) (index[name] ??= []).push(`${family}/${kind}/${name}`)
    }
  }
  return Object.fromEntries(Object.keys(index).sort().map(n => [n, index[n].sort()]))
}

export function writeBags (folder) {
  const file = join(folder, BAGS)
  mkdirSync(join(folder, 'test'), { recursive: true })
  writeFileSync(file, JSON.stringify(bagsOf(folder), null, 2) + '\n')
  return file
}
