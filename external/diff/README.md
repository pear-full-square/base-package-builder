# diff

A package's build against its release: the same, what differs, new, or not built.

Each folder a sources folder: its `<org>/manifest.json` read, the
package's entry in it, its bundle beside it. The same content, the
manifest entries' `content`, is the same package; else its two bundles
compared file by file, as `compare` does, their test reports left out,
the addons the two entries'.

## Signature

`diff(exec, { args, flags })`: requested as `bundle/diff <org>/<package>
--build=<folder> --release=<folder>`.

## Arguments

- `args`: the package, `<org>/<package>`.
- `flags`: `build`, the sources folder it was built into; `release`, the
  one it was released into.

## Returns

What it found, said, its outcome first:

- `Not built: <org>/<package> is not in <build>.`
- `New: <org>/<package> is built, not released in <release>.`
- `Same: <org>/<package> as built is its release, its test reports
  aside.`
- `Differs: <org>/<package> as built against its release, its test
  reports aside.`, then a line a file and whether the resolutions and
  the addons differ, as `compare` says them.

Its first line is logged at `info`.

## Errors

- The package not given as `<org>/<package>`, or a folder not given: the
  usage.
- A manifest that does not read, or an entry's bundle not there.
