// A package's dispatcher at assembly (lib/README.md; README.md, "The
// dispatcher"): its handler mapping generated at assembly from its actions'
// records (mappingFrom, writeMapping), an owned mapping kept as written
// (ownsMapping); checked, once, at assembly and at bundling (checkMapping,
// checkEntries), a malformed entry refused, nothing written; its
// main.js the fixed dispatcher, the package's own dispatcher/main.js (a base
// folder, taken by its base update) copied to its root (copyMain), nothing
// generated in it. The dispatcher itself, its code and its tests, the
// builder's dispatcher/.
import { readFileSync, copyFileSync, existsSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import lex from 'bare-module-lexer'

// The mapping file, and an entry's fields, every one stated, no other (no
// flags: they are added on, not mapped): its protocol (a context path, one
// or more segments, cpi/task) and its action (one name, no /), its input
// and output variants (a name each until AVRO), its handler
// (<org>/<module>/<function>), and build (run standalone, from the bundle
// on its own) and runtime (in the runtime's mapping).
const MAPPING = 'handlers/mapping/mapping.json'
const FIELDS = ['protocol', 'action', 'input', 'output', 'handler', 'build', 'runtime']
const PROTOCOL = /^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/
const ACTION = /^[a-z0-9-]+$/
const HANDLER = /^[a-z0-9-]+\/[a-z0-9-]+\/[A-Za-z_$][\w$]*$/
// The entries every bundle has, the dispatcher's own: never in the mapping.
const RESERVED = ['bundle/run', 'bundle/deploy']
// What a module's index.js exports by a function's own name, read from its
// text (bare-module-lexer): its own exports, and what it exports from its
// files unrenamed (export { a } from); a re-export renamed (export { a as
// b } from) or of everything (export * from) not counted.
function exportsOf (file) {
  const text = readFileSync(file)
  const { exports, imports } = lex(text)
  const named = imports.filter(i => i.type & lex.constants.REEXPORT).flatMap(i => {
    const braces = /\{([^}]*)\}/.exec(text.toString('utf8', i.position[0], i.position[1]))
    return braces ? braces[1].split(',').map(n => n.trim()).filter(n => /^[\w$]+$/.test(n)) : []
  })
  return new Set([...exports.map(e => e.name), ...named])
}

// A mapping's entries, an object keyed on <protocol>/<action> whole, each
// checked: every field there and no other, build and runtime booleans and
// not both false, its protocol a path and its action one name, its key its
// protocol and action, not a reserved one (bundle/run, bundle/deploy), its
// handler <org>/<module>/<function>, its handler's module carried and
// exporting the function by its own name. moduleOf(<org>/<module>): the
// folder of a module the package carries, null when it carries none such.
// where(key): what a problem names, the entry's place. -> { entries,
// problems }.
export function checkEntries (mapping, moduleOf, where = key => `${MAPPING}, ${key}`) {
  const entries = []
  const problems = []
  for (const [key, e] of Object.entries(mapping)) {
    const say = what => problems.push(`${where(key)}: ${what}`)
    if (!e || typeof e !== 'object' || Array.isArray(e)) { say('not an entry'); continue }
    const missing = FIELDS.filter(f => e[f] === undefined)
    if (missing.length) { say(`no ${missing.join(', ')}`); continue }
    const before = problems.length
    const other = Object.keys(e).filter(f => !FIELDS.includes(f))
    if (other.length) say(`${other.join(', ')}: not an entry's field`)
    if (typeof e.build !== 'boolean' || typeof e.runtime !== 'boolean') say('build and runtime, each true or false')
    else if (!e.build && !e.runtime) say('both flags false: neither run standalone nor in the runtime')
    if (typeof e.protocol !== 'string' || !PROTOCOL.test(e.protocol)) say(`its protocol, ${e.protocol}, not a path of names`)
    if (typeof e.action !== 'string' || !ACTION.test(e.action)) say(`its action, ${e.action}, not one name`)
    if (key !== `${e.protocol}/${e.action}`) say(`its protocol and action, ${e.protocol}/${e.action}, not its key`)
    if (RESERVED.includes(key)) say('reserved, a dispatcher\'s own entry')
    if (typeof e.handler !== 'string' || !HANDLER.test(e.handler)) say(`its handler, ${e.handler}, not <org>/<module>/<function>`)
    else {
      const [org, mod, fn] = e.handler.split('/')
      const at = moduleOf(`${org}/${mod}`)
      if (!at) say(`its handler's module, ${org}/${mod}, not carried`)
      else if (!existsSync(join(at, 'index.js')) || !exportsOf(join(at, 'index.js')).has(fn)) say(`its handler, ${fn}, not exported by ${org}/${mod} by its own name`)
    }
    if (problems.length === before) entries.push(Object.fromEntries(FIELDS.map(f => [f, e[f]])))
  }
  return { entries, problems }
}

// The package's mapping as written, handlers/mapping/mapping.json, its
// entries checked (checkEntries). moduleOf: the package's modules/ by
// default; the root's, for an assembly checking before it writes. No
// mapping file: no entries.
const carried = folder => m => existsSync(join(folder, 'modules', m)) ? join(folder, 'modules', m) : null
export function checkMapping (folder, moduleOf = carried(folder)) {
  const file = join(folder, MAPPING)
  if (!existsSync(file)) return { entries: [], problems: [] }
  let mapping = null
  try { mapping = JSON.parse(readFileSync(file, 'utf8')) } catch (err) { return { entries: [], problems: [`${MAPPING}: not JSON, ${err.message}`] } }
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) return { entries: [], problems: [`${MAPPING}: not an object of entries keyed on <protocol>/<action>`] }
  return checkEntries(mapping, moduleOf)
}

// An owned mapping: the package declares handlers/mapping/ owned (its
// package.json's owns), its mapping kept as written, nothing generated.
export const ownsMapping = folder => (JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')).owns ?? []).some(o => String(o).replace(/\/+$/, '') === 'handlers/mapping')

// The mapping generated from the package's actions' records: every
// action's folder, a folder of protocols/ with no folder below it, at least
// two deep, its path the key <protocol>/<action>, its record action.json
// beside its page: { handler, build, runtime, input, output }. Its own
// and its bases', as its base update brought them. An entry the record's
// fields, its protocol and action from its folder's path, in key order; an
// action's folder without its record, or one that does not read, a
// problem. -> { mapping, problems }, a problem named by its record.
const RECORD = 'action.json'
export const recordPath = key => `protocols/${key}/${RECORD}`
export function mappingFrom (folder) {
  const root = join(folder, 'protocols')
  const isDir = p => statSync(p).isDirectory()
  const actions = []
  const walk = rel => {
    const below = readdirSync(join(root, rel)).sort().filter(n => isDir(join(root, rel, n)))
    if (!below.length && rel.includes('/')) actions.push(rel)
    for (const n of below) walk(rel ? `${rel}/${n}` : n)
  }
  if (existsSync(root)) walk('')
  const mapping = {}
  const problems = []
  for (const key of actions) {
    const file = join(root, key, RECORD)
    if (!existsSync(file)) { problems.push(`${recordPath(key)}: not there, an action's folder without its record`); continue }
    let record = null
    try { record = JSON.parse(readFileSync(file, 'utf8')) } catch (err) { problems.push(`${recordPath(key)}: not JSON, ${err.message}`); continue }
    if (!record || typeof record !== 'object' || Array.isArray(record)) { problems.push(`${recordPath(key)}: not a record, { handler, build, runtime, input, output }`); continue }
    mapping[key] = { protocol: dirname(key), action: key.slice(key.lastIndexOf('/') + 1), ...record }
  }
  return { mapping, problems }
}

// The generated mapping written, handlers/mapping/mapping.json, the same
// at every run.
export function writeMapping (folder, mapping) {
  mkdirSync(join(folder, dirname(MAPPING)), { recursive: true })
  writeFileSync(join(folder, MAPPING), JSON.stringify(mapping, null, 2) + '\n')
}
// The refusal, a line naming each problem: what the tools say on standard
// error, exit 2, before they write anything (package-assemble.js,
// package-bundle.js).
export const refusedLine = problems => `the handler mapping refused: ${problems.join('; ')}`

// The fixed dispatcher, its source in the package and its place: the
// package's dispatcher/main.js, copied to its root as main.js.
export const DISPATCHER = 'dispatcher/main.js'
export const MAIN = 'main.js'
// main.js copied from the package's dispatcher/main.js, byte for byte (its
// having one checked at the caller's boundary).
export function copyMain (folder) {
  copyFileSync(join(folder, DISPATCHER), join(folder, MAIN))
}
