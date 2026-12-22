// A package's modules assembled into its folder, as a program: a thin
// wrapper over the handler of package/assemble (external/assemble, its
// README.md and its header: what it writes and why).
//   bare package-assemble.js <package folder> [--root=<folder>]
// Its arguments a form's, as the dispatcher reads them (--<name>=<value>,
// --<name>), the handler run with an exec of its own, its log kept off
// this output. One line of JSON, its step assemble's record: { modules,
// thirdParty, unresolved }. assemble({ args, print, printError }), the
// program, is exported: its exit code its answer (0 assembled, 2 refused:
// no package folder given, or its handler mapping, a line on stderr naming
// each entry and what is wrong).
import process from 'bare-process'
import { resolve } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { assemble as handler } from './external/assemble/index.js'

const formOf = argv => ({ args: argv.filter(a => !a.startsWith('--')), flags: Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => a.includes('=') ? [a.slice(2, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a.slice(2), true])) })

// The program: the arguments, a line of standard output, a line of
// standard error. -> its exit code.
export async function assemble ({ args, print, printError }) {
  let line = null
  const exec = { log: () => {}, step: async (event, said, fn) => { const r = await fn(); if (event === 'assemble') line = r; return r } }
  // catch: the handler's refusal: its message on standard error, exit 2
  try { await handler(exec, formOf(args)) } catch (err) { printError(err.message); return 2 }
  print(JSON.stringify(line))
  return 0
}

// Started as the program (not imported).
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  // console: the program's output: its line on standard output, a refusal on standard error
  process.exitCode = await assemble({ args: process.argv.slice(2), print: line => console.log(line), printError: line => console.error(line) })
}
