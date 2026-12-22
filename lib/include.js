// A package's include file (lib/README.md; README.md, "The dispatcher"):
// include.js at its root, written by package/assemble, an import a line for
// every own .js file, so package/bundle packs every file from it with its
// imports resolved; never run. Its own files: all but example/, the
// third-party code (modules/node_modules/) and the include file itself;
// sorted, so a second run writes it byte for byte the same. The fixed
// main.js imported as its copy at the root, where it runs and its imports
// resolve; its source, dispatcher/main.js, not code where it sits (its
// imports name the package's root), packed as a file like the rest.
//   includeOf(folder) -> its text
//   writeInclude(folder) -> its path, written
import { writeFileSync } from 'bare-fs'
import { join } from 'bare-path'
import { walk } from './walk.js'
import { DISPATCHER } from './dispatcher.js'

export const INCLUDE = 'include.js'

const HEADER = [
  '// The include file: every own .js file imported, so the bundle is packed',
  '// from it, each with its imports resolved; written by package/assemble,',
  '// never edited by hand, never run.'
]

// Left out, with all below it: example/, the third-party code.
const skip = r => r === 'example' || r === 'modules/node_modules'

// Not imported: the include file itself, the fixed main.js's source.
const NOT_CODE = [INCLUDE, DISPATCHER]

// The package's own .js files, relative paths, sorted.
export const ownFiles = folder => walk(folder, { skip }).filter(f => !f.link && f.path.endsWith('.js') && !NOT_CODE.includes(f.path)).map(f => f.path).sort()

export function includeOf (folder) {
  return [...HEADER, ...ownFiles(folder).map(p => `import './${p}'`), ''].join('\n')
}

export function writeInclude (folder) {
  const file = join(folder, INCLUDE)
  writeFileSync(file, includeOf(folder))
  return file
}
