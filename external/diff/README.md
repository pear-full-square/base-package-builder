# diff

A package's build against its release: the same, what differs, new, or not built.

## Request

- **Form**: `bundle/diff <org>/<package> --build=<folder> --release=<folder>`.
- **Function**: `diff(exec, { args, flags })`.

## Input

- **package**: the package, `<org>/<package>`.
- **build**: the sources folder it was built into.
- **release**: the sources folder it was released into.

## Output

- **Same, differs, new or not built**: the package as built against its release, its test reports aside.
- **The same content**: the manifest entries' `content` equal, the bundles compared file by file otherwise.
