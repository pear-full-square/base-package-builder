# bundle

The handler of `package/bundle`: a package packed from its `include.js` into a Bare bundle.

## Function

- **Form**: `bundle(exec, { args, flags })`.
- **Its script**: `package-bundle.js`, a program running it.

## Boundary

- **Checked once**: the package folder a package, the root a root; refused otherwise.

## Dry run

- **Nothing written**: what it would write, said.
