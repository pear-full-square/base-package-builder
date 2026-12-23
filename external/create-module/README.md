# create-module

The handler of `package/create-module`: a module's structure set up in a package, the package naming it.

## Function

- **Form**: `createModule(exec, { args, flags })`.

## Boundary

- **Checked once**: the package folder a package, its `package.json` and its `LICENSE`, the module's name `<org>/<module>`; refused otherwise.

## Dry run

- **Nothing written**: what it would add, said.
