// base-package-builder: the one-package tools, a package assembled,
// bundled and pre-released (README.md beside it; lib/README.md, a line a
// file).
//   package-assemble.js   a package's modules/ written, its dispatcher
//   package-bundle.js     a package written as a bundle into a sources folder
//   package-test.js       a package's pre-release, its report
//   external/             the protocol bundle's handlers, fn(exec, form):
//                         compare, diff, validate
//   lib/dispatcher.js     a package's dispatcher and test runner
//   lib/report.js         a package's test report
//   lib/copy.js           a folder copied as a unit
//   lib/walk.js           every file under a folder
//   lib/closure.js        what a set of modules runs on, all the way down
//   lib/layers.js         the two layers as a root gives them: its modules,
//                         a modules/ folder's, the copy filters, its
//                         platforms
//   lib/generic.js        the generic layer, the builder's base layer of a
//                         package, and a package's folder diffed against the
//                         builder package's over it
export { assemble } from './package-assemble.js'
export { bundle, bundlePackage, contentOf, isReport } from './package-bundle.js'
export { preRelease } from './package-test.js'
export { compare } from './external/compare/index.js'
export { diff } from './external/diff/index.js'
export { validate } from './external/validate/index.js'
export { writeDispatcher } from './lib/dispatcher.js'
export { REPORT, READABLE, statusOf, reportOf, render, failureLine } from './lib/report.js'
export { copy } from './lib/copy.js'
export { LAYER, GENERIC, MODULES, onGeneric, genericOf, ownOf, disjoint } from './lib/generic.js'
