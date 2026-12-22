// The handler of package/test run in a process of its own (not a test
// file): the form its one argument, as JSON; a stand-in exec (stand-in.js).
// Its last line of standard output, as JSON: { answer, entries }, or {
// error } when it threw. The runs it starts write their unit lines on its
// standard error, kept off the test's own output by the test that runs it.
import { test } from '../../index.js'
import { standInExec } from '../stand-in.js'

const exec = standInExec()
let said
// catch: what the handler threw: its message, the test's to read
try { said = { answer: await test(exec, JSON.parse(Bare.argv.at(-1))), entries: exec.entries } } catch (err) { said = { error: err.message } }
// console: the outcome, read by test.test.js
console.log(JSON.stringify(said))
