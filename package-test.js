// A package's pre-release, as a program: a thin wrapper over the handler of
// package/test (external/test, its README.md and its header: what it runs
// and writes, and why).
//   bare package-test.js <package folder>... [--out=<folder>] [--force] [--root=<folder>] [--hosts=<platform>,...]
// Its arguments a form's, as the dispatcher reads them (--<name>=<value>,
// --<name>), the handler run with an exec of its own: its log at error
// (a run not passed, its answer message, a line each) on standard error,
// the rest kept off this output. One line of JSON a package, its step
// package's: { package, report, ok, content }, report one of current
// (nothing run), written. preRelease({ args, print, printError }), the
// program, is exported: its exit code its answer (0 every one passed, 1
// one did not, 2 refused: no package folder given, or a package refused by
// its assembly or its bundling, its handler mapping, said on stderr; the
// packages after it not built).
import process from 'bare-process'
import { resolve } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { test as handler } from './external/test/index.js'

const formOf = argv => ({ args: argv.filter(a => !a.startsWith('--')), flags: Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => a.includes('=') ? [a.slice(2, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a.slice(2), true])) })

// The program: the arguments, a line of standard output, a line of
// standard error. -> its exit code.
export async function preRelease ({ args, print, printError }) {
  let failed = 0
  const kept = line => { if (!line.ok) failed++; print(JSON.stringify(line)) }
  const exec = { log: (level, event, line) => { if (level === 'error') printError(line) }, step: async (event, said, fn) => { const r = await fn(); if (event === 'package') kept(r); return r } }
  // catch: the handler's refusal: its message on standard error, exit 2
  try { await handler(exec, formOf(args)) } catch (err) { printError(err.message); return 2 }
  return failed ? 1 : 0
}

// Started as the program (not imported).
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  // console: the program's output: a line a package on standard output; a run not passed, a refusal on standard error
  process.exitCode = await preRelease({ args: process.argv.slice(2), print: line => console.log(line), printError: line => console.error(line) })
}
