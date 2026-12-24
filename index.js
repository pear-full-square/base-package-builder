// base-package-builder: the one-package tools, a package assembled,
// bundled and pre-released, its actions (README.md beside it; lib/README.md,
// a line a file).
//   external/             the handlers, fn(exec, form), each an action of
//                         the protocol package or bundle:
//                         package: assemble, bundle, test, diff,
//                         baseUpdate, moduleUpdate, createModule, seeAlso
//                         bundle: compare, validate, baseDiff, basePush,
//                         modulePush
//   package-assemble.js   package/assemble as a program, a thin wrapper
//   package-bundle.js     package/bundle as a program, a thin wrapper
//   package-test.js       package/test as a program, a thin wrapper
//   lib/dispatcher.js     a package's mapping generated and checked, its
//                         main.js copied
//   lib/include.js        a package's include file, every own .js file
//                         imported
//   lib/links.js          every page's ## Links, its ## See also
//                         refreshed, and modules/README.md
//   lib/report.js         a package's test report against a bundle's content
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
//   internal/page/        a package's pages, a page's lines, a link's line
//   internal/see-also/    a page's ## See also read, written, refreshed and
//                         set aside
export { assemble } from './external/assemble/index.js'
export { bundle, bundlePackage, contentOf, isReport } from './external/bundle/index.js'
export { test } from './external/test/index.js'
export { compare } from './external/compare/index.js'
export { diff } from './external/diff/index.js'
export { validate } from './external/validate/index.js'
export { baseDiff } from './external/base-diff/index.js'
export { basePush } from './external/base-push/index.js'
export { baseUpdate } from './external/base-update/index.js'
export { modulePush } from './external/module-push/index.js'
export { moduleUpdate } from './external/module-update/index.js'
export { createModule } from './external/create-module/index.js'
export { seeAlso } from './external/see-also/index.js'
export { copyMain } from './lib/dispatcher.js'
export { writeInclude } from './lib/include.js'
export { writeLinks } from './lib/links.js'
export { REPORT, READABLE, statusOf, reportOf } from './lib/report.js'
export { copy } from './lib/copy.js'
export { chainOf, holdsBase, ownerOf, ownersOf, filesOf, inBase, changes, hidden, writeChanges } from './lib/generic.js'
