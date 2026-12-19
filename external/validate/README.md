# validate

The handler of `bundle/validate`: a bundle checked against its root's modules, third-party code and licences.

## Function

- **Form**: `validate(exec, { args, flags })`.
- **The modules**: each against its folder in the root, what is not the repository's left out.
- **The third-party files**: each against the root's `node_modules/`, an omitted module's stub left out.
- **The licence files**: each third-party module's licence in the bundle.
