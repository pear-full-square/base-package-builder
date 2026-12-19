# compare

The handler of `bundle/compare`: what a second bundle adds, removes and changes against the first.

## Function

- **Form**: `compare(exec, { args })`.

## Also exported

- **differences(a, b)**: what the second bundle adds, removes and changes against the first.
- **differ(d)**: whether those differences are any.
- **said(d)**: those differences in lines.
- **answered(exec, event, message)**: the message, its first line logged at `info`.
