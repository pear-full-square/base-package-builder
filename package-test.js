// A package's pre-release: its final test run, and the report that proves
// it. For each package: assembled and bundled into the sources
// (package-assemble.js, package-bundle.js, in this process, their own lines
// kept off this output); when its test report (test-reports/full.json)
// names the bundle's content and passed, it is current and nothing is run.
// Else its full set is run from the bundle, a process with the Bare
// running (SOURCES the sources folder), the report written (passed or
// not; full.json, and full.md, the same to read), and the package bundled
// again with it: a release holds the report of its own pre-release.
// Nothing changed, nothing rerun: the same bundle comes out.
//   bare package-test.js <package folder>... [--out=<folder>] [--force] [--root=<folder>] [--hosts=<platform>,...]
//     --force   run the set even when the report is current
//     --root    the root the packages are built from (package-assemble.js,
//               package-bundle.js), its sources/ the default out; the
//               current folder by default
//     --hosts   the platforms the bundles' addons are resolved for
//               (package-bundle.js); every platform of the release by default
// One line a package: { package, report, ok, content }, report one of
// current (nothing run), written; a failing unit named on stderr.
// preRelease({ args, print, printError }), the program, is exported: its
// exit code its answer (0 every one passed, 1 one did not, 2 no package
// folder given).
import process from 'bare-process'
import os from 'bare-os'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'bare-fs'
import { join, resolve, dirname, basename } from 'bare-path'
import { fileURLToPath } from 'bare-url'
import { spawnSync } from 'bare-subprocess'
import { REPORT, READABLE, statusOf, reportOf, render, failureLine } from './lib/report.js'
import { assemble } from './package-assemble.js'
import { bundle } from './package-bundle.js'

// A package's organisation: the folder it is in (haiccing/, splectral/).
const orgOf = folder => basename(dirname(folder))

// The program: the arguments, a line of standard output, a line of
// standard error. -> its exit code.
export async function preRelease ({ args, print, printError }) {
  const folders = args.filter(a => !a.startsWith('--')).map(a => resolve(a))
  if (!folders.length) { printError('usage: package-test.js <package folder>... [--out=<folder>] [--force] [--root=<folder>] [--hosts=<platform>,...]'); return 2 }
  const root = resolve(args.filter(a => a.startsWith('--root=')).at(-1)?.slice('--root='.length) || '.')
  const out = resolve(args.find(a => a.startsWith('--out='))?.slice(6) ?? join(root, 'sources'))
  const hosts = args.filter(a => a.startsWith('--hosts=')).at(-1)
  const force = args.includes('--force')
  const quiet = () => {}

  async function build (folder) {
    const org = orgOf(folder)
    if (assemble({ args: [folder, `--root=${root}`], print: quiet, printError }) !== 0) throw new Error(`failed: package-assemble.js ${folder}`)
    if (await bundle({ args: [folder, `--out=${out}`, `--org=${org}`, `--root=${root}`, ...(hosts ? [hosts] : [])], print: quiet, printError }) !== 0) throw new Error(`failed: package-bundle.js ${folder}`)
    return JSON.parse(readFileSync(join(out, org, 'manifest.json'), 'utf8')).packages[`${org}/${basename(folder)}`]
  }

  let failed = 0
  for (const folder of folders) {
    const name = `${orgOf(folder)}/${basename(folder)}`
    let entry = await build(folder)
    let report = 'current'
    if (force || statusOf(folder, entry.content) !== 'current') {
      // the full set, from the bundle, each unit its own process: its result the last line
      const env = { ...Object.fromEntries(Object.keys(process.env).map(k => [k, process.env[k]])), SOURCES: out }
      const ran = spawnSync(os.execPath(), [join(out, entry.file), '/test/full'], { stdio: ['ignore', 'pipe', 'inherit'], env })
      let result = null
      // catch: no result line (the run broke off): not passed, no units
      try { result = JSON.parse(ran.stdout.toString().trim().split('\n').at(-1)) } catch { result = { ok: false, units: [] } }
      mkdirSync(join(folder, 'test-reports'), { recursive: true })
      const r = { package: name, content: entry.content, bare: Bare.version, date: new Date().toISOString(), set: 'full', ok: result.ok === true, units: result.units ?? [] }
      writeFileSync(join(folder, REPORT), JSON.stringify(r, null, 2) + '\n')
      writeFileSync(join(folder, READABLE), render(r))
      report = 'written'
      // bundled again, the report in it: its content the same, by what the hash leaves out
      const again = await build(folder)
      if (again.content !== entry.content) throw new Error(`${name}: its content changed by adding the report (${entry.content} -> ${again.content})`)
      entry = again
      for (const u of result.units ?? []) if (!u.ok) printError(`${name}: ${u.unit}: ${(u.failures ?? []).map(failureLine).join('; ') || 'failed'}`)
    }
    // the report to read: there, and as the report says (written again when
    // not, nothing run; the bundle built again to hold it)
    else {
      const r = reportOf(folder)
      const text = render(r)
      if (!existsSync(join(folder, READABLE)) || readFileSync(join(folder, READABLE), 'utf8') !== text) { writeFileSync(join(folder, READABLE), text); entry = await build(folder) }
    }
    const ok = statusOf(folder, entry.content) === 'current'
    if (!ok) failed++
    print(JSON.stringify({ package: name, report, ok, content: entry.content }))
  }
  return failed ? 1 : 0
}

// Started as the program (not imported).
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  // console: the program's output: a line a package on standard output; a failing unit, the usage on standard error
  process.exitCode = await preRelease({ args: process.argv.slice(2), print: line => console.log(line), printError: line => console.error(line) })
}
