# compare

Two bundles compared file by file: what the second adds, removes and changes against the first.

## Request

- **Form**: `bundle/compare <bundle> <bundle>`.
- **Function**: `compare(exec, { args })`.

## Input

- **The two bundles**: the first and the second bundle file.

## Output

- **Same or differs**: the second against the first, a line a file added, removed or changed.
- **Resolutions and addons**: whether they differ.
- **Reports aside**: the test reports are left out, as a bundle's content leaves them out.

## Also exported

- **differences(a, b)**: what the second bundle adds, removes and changes against the first.
- **differ(d)**: whether those differences are any.
- **said(d)**: those differences in lines.
- **answered(exec, event, message)**: the message, its first line logged at `info`.
