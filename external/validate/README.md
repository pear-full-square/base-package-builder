# validate

A bundle checked against what it was built from, a root's folders: the modules, the third-party code, their licences.

File by file, against the root's folders: no git needed, a root of
clones or a workspace alike. Its release is `diff`'s.

## Signature

`validate(exec, { args, flags })`: requested as `bundle/validate
<bundle> --root=<folder>`.

## Arguments

- `args`: the bundle file.
- `flags`: `root`, the root it was built from: its `package.json`'s
  workspaces, its `node_modules/`.

## Returns

What it found, said: `Valid: <bundle> holds what it was built from in
<root>.`, then a line each, counted:

- **The modules**: each in the bundle, `/modules/<org>/<module>/`,
  against its folder in the root, one of its workspaces; what is not the
  repository's left out, as a package's copy leaves it out
  (`skipModule`), and links and `*.bare` files, as the bundle leaves
  them.
- **The third-party files**: each against the root's `node_modules/`,
  an omitted module's stub left out, the package's `assemble.omit` over
  the root's.
- **The licence files**: each third-party module's in the root, each in
  the bundle.

Its first line is logged at `info`.

## Errors

- The bundle or the root not given: the usage.
- A difference: `Not valid: <bundle> against <root>, <n> differences.`,
  then a line each, `<path in the bundle>: <what>`: missing from the
  bundle, not in the root, changed; a module not one of the root's; a
  licence file missing from the bundle.

