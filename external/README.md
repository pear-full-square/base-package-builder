# external/

The builder's handlers, each an action of the protocol `bundle`, run on bundles and sources folders.

## Links

- [compare](compare/)
- [diff](diff/)
- [validate](validate/)

## Handlers

- **A handler**: `fn(exec, form)`, named for its action, the form `{ protocol, action, uri, args, flags }`.
- **Logging**: through `exec.log` and `exec.step`.
- **Its answer**: in natural language, the outcome first, a fact a line, a failure thrown.
