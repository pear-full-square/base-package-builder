# external/

The builder's actions, each a handler of the protocol `bundle`, run on bundles and sources folders.

Each `fn(exec, form)`: the execution context first, then the form,
`{ protocol, action, uri, args, flags }`. Each logs through `exec.log`
and `exec.step` and answers in natural language, the outcome first, a
fact a line; a failure thrown.

## Links

- [compare](compare/)
- [diff](diff/)
- [validate](validate/)
