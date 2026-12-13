# lib/

What the tools share: the dispatcher, the report, the copy and its walk, the closure, the two layers, the generic layer.

## Parts

- `dispatcher.js`: a package's dispatcher and test runner, written into it (`writeDispatcher`).
- `report.js`: a package's test report, read against a bundle's content, rendered to read (`statusOf`, `reportOf`, `render`).
- `copy.js`: a folder copied as a unit (`copy`).
- `walk.js`: every file under a folder (`walk`).
- `closure.js`: what a set of modules runs on, all the way down (`closure`).
- `layers.js`: the two layers as a root gives them, its modules and the copy filters, and its platforms (`modulesOf`, `modulesIn`, `skipModule`, `skipThirdParty`, `platformsOf`).
- `generic.js`: the generic layer, the builder's base layer of a package, its paths, and a package's folder diffed against the builder package's over it (`LAYER`, `disjoint`).
