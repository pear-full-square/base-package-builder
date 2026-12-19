// base-package-builder: the one-package tools, a package assembled,
// bundled and pre-released (README.md beside it; lib/README.md, a line a
// file).
//   package-assemble.js   a package's modules/ written, its dispatcher
//   package-bundle.js     a package written as a bundle into a sources folder
//   package-test.js       a package's pre-release, its report
//   external/             the protocol bundle's handlers, fn(exec, form):
//                         compare, diff, validate, baseDiff, basePush,
//                         baseUpdate, modulePush, moduleUpdate
//   lib/dispatcher.js     a package's dispatcher
//   lib/report.js         a package's test report
//   lib/copy.js           a folder copied as a unit
//   lib/walk.js           every file under a folder
//   lib/closure.js        what a set of modules runs on, all the way down
//   lib/layers.js         the two layers as a root gives them: its modules,
//                         a modules/ folder's, the copy filters, its
//                         platforms
//   lib/generic.js        each named folder's owner down the base chain,
//                         and the base folders a package pushes and takes
//   lib/bundle-base.js    a package's bundle and its base's repository
//                         checked, the base diff's and push's boundary
export { assemble } from './package-assemble.js'
export { bundle, bundlePackage, contentOf, isReport } from './package-bundle.js'
export { preRelease } from './package-test.js'
export { compare } from './external/compare/index.js'
export { diff } from './external/diff/index.js'
export { validate } from './external/validate/index.js'
export { baseDiff } from './external/base-diff/index.js'
export { basePush } from './external/base-push/index.js'
export { baseUpdate } from './external/base-update/index.js'
export { modulePush } from './external/module-push/index.js'
export { moduleUpdate } from './external/module-update/index.js'
export { writeDispatcher } from './lib/dispatcher.js'
export { REPORT, READABLE, statusOf, reportOf, render, failureLine } from './lib/report.js'
export { copy } from './lib/copy.js'
export { chainOf, holdsBase, ownerOf, ownersOf, filesOf, inBase, changes, hidden, writeChanges } from './lib/generic.js'
