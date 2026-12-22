// A package written as a Bare bundle into a sources folder, as a program: a
// thin wrapper over the handler of package/bundle (external/bundle, its
// README.md and its header: what it writes and why).
//   bare package-bundle.js <package folder> [--out=<folder>] [--org=<org>] [--root=<folder>] [--hosts=<platform>,...]
// Its arguments a form's, as the dispatcher reads them (--<name>=<value>,
// --<name>), the handler run with an exec of its own, its log kept off
// this output. One line of JSON, its step bundle's manifest entry, its
// addons counted. bundle({ args, print, printError }), the program, its
// exit code its answer (0 bundled, 2 refused: no package folder given, or
// its handler mapping, a line on stderr naming each entry and what is
// wrong, nothing written). The handler's functions kept here as they were:
// bundlePackage, contentOf, isReport, isLicence, thirdPartyOf, orgOf.
import process from 'bare-process'
import { resolve } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { bundle as handler } from './external/bundle/index.js'

export { bundlePackage, contentOf, isReport, isLicence, thirdPartyOf, orgOf } from './external/bundle/index.js'

const formOf = argv => ({ args: argv.filter(a => !a.startsWith('--')), flags: Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => a.includes('=') ? [a.slice(2, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a.slice(2), true])) })

// The program: the arguments, a line of standard output, a line of
// standard error. -> its exit code.
export async function bundle ({ args, print, printError }) {
  let entry = null
  const exec = { log: () => {}, step: async (event, said, fn) => { const r = await fn(); if (event === 'bundle') entry = r; return r } }
  // catch: the handler's refusal: its message on standard error, exit 2
  try { await handler(exec, formOf(args)) } catch (err) { printError(err.message); return 2 }
  print(JSON.stringify({ ...entry, addons: entry.addons.length }))
  return 0
}

// Started as the program (not imported).
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  // console: the program's output: its line on standard output, a refusal on standard error
  process.exitCode = await bundle({ args: process.argv.slice(2), print: line => console.log(line), printError: line => console.error(line) })
}
