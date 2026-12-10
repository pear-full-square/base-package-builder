# compare

Two bundles compared file by file: what the second adds, removes and changes against the first.

Their test reports left out, as a bundle's content leaves them out; and
whether their resolutions and their addons differ. It reads the two
bundle files only.

## Signature

`compare(exec, { args })`: requested as `bundle/compare <bundle>
<bundle>`.

## Arguments

- `args`: the two bundle files, the first and the second.

## Returns

What it found, said: `Same: <second> holds what <first> holds, its test
reports aside.`, or `Differs: <second> against <first>, its test reports
aside.`, then a line a file, `Added: <path>`, `Removed: <path>`,
`Changed: <path>`, and whether `The resolutions` and `The addons` differ
or are the same. Its first line is logged at `info`.

## Errors

- A bundle not given: the usage.
- A file that is not there, or not a bundle.

## Also exported

- `differences(a, b)`: two bundles read, what the second adds, removes
  and changes against the first, its test reports left out: `{ added,
  removed, changed, resolutions, addons }`, the last two whether they
  differ.
- `differ(d)`: whether those differences are any.
- `said(d)`: those differences in lines, a fact a line.
- `answered(exec, event, message)`: the message, its first line logged
  at `info` under the event; each handler's answer.
