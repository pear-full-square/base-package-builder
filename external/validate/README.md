# validate

A bundle checked against what it was built from, a root's folders: the modules, the third-party code, their licences.

## Request

- **Form**: `bundle/validate <bundle> --root=<folder>`.
- **Function**: `validate(exec, { args, flags })`.

## Input

- **bundle**: the bundle file.
- **root**: the root it was built from, its workspaces and its `node_modules/`.

## Output

- **Valid or not valid**: the bundle against the root, file by file, each difference a line.
- **The modules**: each against its folder in the root, what is not the repository's left out.
- **The third-party files**: each against the root's `node_modules/`, an omitted module's stub left out.
- **The licence files**: each third-party module's licence in the bundle.
