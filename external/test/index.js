// test: package/test, a package's pre-release: its final test run, and the
// report that proves it (README.md beside it). For each package: assembled
// and bundled into the sources (assemble's and bundle's code, in this
// process); when its test report (test-reports/full/full.json) names the
// bundle's content and passed, it is current and nothing is run. Else its
// full composite is run from the bundle, a process with the Bare running
// (test/run-bag full, a standalone run: HAICC_BUILD set, here and in its
// environment; SOURCES the sources folder; HAICC_REPORT_FOLDER the
// package's folder and HAICC_REPORT_CONTENT the bundle's content; its unit
// lines on standard error, its answer the last line of standard output),
// the run writing the report itself (passed or not; full.json, and full.md,
// the same to read), and the package bundled again with it: a release
// holds the report of its own pre-release. This handler writes no report.
// Nothing changed, nothing rerun: the same bundle comes out.
//   package/test <package folder>... [--out=<folder>] [--force] [--root=<folder>] [--hosts=<platform>,...]
//     --force   run full even when the report is current
//     --root    the root the packages are built from, its sources/ the
//               default out; the current folder by default
//     --hosts   the platforms the bundles' addons are resolved for; the
//               root's by default (its package.json's assemble.platforms)
// A line a package, { package, report, ok, content }, report one of
// current (nothing run), written: the result of its step package, one a
// package (package-test.js prints each). A run not passed: its answer
// message as it is, a line each named by the package, logged at error and
// in the answer. A package refused by its assembly or its bundling (its
// handler mapping): thrown, the packages after it not built. A dry run:
// what it would do, said, nothing written.
import process from 'bare-process'
import os from 'bare-os'
import { join, basename } from 'bare-path'
import { spawnSync } from 'bare-subprocess'
import { statusOf } from '../../lib/report.js'
import { assemblyOf, writeAssembly } from '../assemble/index.js'
import { optionsOf, mappingChecked, bundlePackage } from '../bundle/index.js'
import { answered } from '../compare/index.js'

const USAGE = 'usage: test <package folder>... [--out=<folder>] [--force] [--root=<folder>] [--hosts=<platform>,...]'

// The boundary, checked once: each package folder a package, the root a
// root, as bundle checks them; its handler mapping checked by its assembly
// and its bundling, each build. -> each its bundling's options.
function boundary (folders, { out, root, hosts }) {
  if (!folders.length) throw new Error(USAGE)
  return folders.map(f => optionsOf(f, { out, root, hosts }))
}

// The full composite run from the bundle, a process of its own, told the folder
// and the content. -> its answer, null when it broke off.
function runFull (out, entry, folder) {
  const env = { ...Object.fromEntries(Object.keys(process.env).map(k => [k, process.env[k]])), SOURCES: out, HAICC_BUILD: os.getEnv('HAICC_BUILD'), HAICC_REPORT_FOLDER: folder, HAICC_REPORT_CONTENT: entry.content }
  const ran = spawnSync(os.execPath(), [join(out, entry.file), 'test/run-bag', 'full'], { stdio: ['ignore', 'pipe', 'inherit'], env })
  // catch: no answer line (the run broke off): none
  try { return JSON.parse(ran.stdout.toString().trim().split('\n').at(-1)) } catch { return null }
}

export async function test (exec, { args, flags }) {
  const dry = flags['dry-run'] === true
  const force = flags.force === true
  const packages = await exec.step('read', `Read ${args.join(', ')}.`, () => boundary(args, flags))
  const names = packages.map(o => `${o.org}/${basename(o.folder)}`)
  if (dry) return answered(exec, 'dryRun', [`Dry run: ${names.length} ${names.length === 1 ? 'package' : 'packages'} to assemble and bundle into ${packages[0].out}, each full composite run from its bundle unless its report is current, nothing written.`, ...names.map(n => `Package: ${n}`)].join('\n'))
  // a standalone run: HAICC_BUILD set here, and in the environment the bundle is run with
  if (!os.hasEnv('HAICC_BUILD')) os.setEnv('HAICC_BUILD', '1')
  // Assembled, then bundled, its mapping checked by each: refused, thrown.
  const build = o => { writeAssembly(assemblyOf(o)); mappingChecked(o.folder); return bundlePackage(o) }
  const lines = []
  let failed = 0
  for (const [i, o] of packages.entries()) {
    const name = names[i]
    const said = []
    const line = await exec.step('package', l => `${l.package}: ${l.report}, ${l.ok ? 'passed' : 'not passed'}.`, async () => {
      let entry = await build(o)
      let report = 'current'
      if (force || statusOf(o.folder, entry.content) !== 'current') {
        const answer = runFull(o.out, entry, o.folder)
        // not passed: its answer message as it is, a line each named by the package
        if (!answer?.ok) said.push(...(answer?.message ?? 'no answer: the run broke off').split('\n').map((l, n) => `${name}: ${n === 0 ? 'test/run-bag full: ' : ''}${l}`))
        report = 'written'
        // bundled again, the report in it: its content the same, by what the hash leaves out
        const again = await build(o)
        if (again.content !== entry.content) throw new Error(`${name}: its content changed by adding the report (${entry.content} -> ${again.content})`)
        entry = again
      }
      return { package: name, report, ok: statusOf(o.folder, entry.content) === 'current', content: entry.content }
    })
    for (const l of said) exec.log('error', 'failed', l)
    if (!line.ok) failed++
    lines.push(`${line.package}: ${line.report}, ${line.ok ? 'passed' : 'not passed'}.`, ...said)
  }
  const counted = `${names.length} ${names.length === 1 ? 'package' : 'packages'}`
  return answered(exec, failed ? 'notPassed' : 'passed', [failed ? `Pre-released: ${counted}, ${failed} not passed.` : `Pre-released: ${counted}, passed.`, ...lines].join('\n'))
}
