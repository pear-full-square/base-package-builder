# external/

The builder's handlers, each an action of the protocol `package` or `bundle`, run on packages and bundles.

## Links

- [assemble](assemble/)
- [bundle](bundle/)
- [test](test/)
- [compare](compare/)
- [diff](diff/)
- [validate](validate/)
- [base-diff](base-diff/)
- [base-push](base-push/)
- [base-update](base-update/)
- [module-push](module-push/)
- [module-update](module-update/)
- [create-module](create-module/)
- [see-also](see-also/)

## Handlers

- **A handler**: `fn(exec, form)`, named for its action, the form `{ protocol, action, uri, args, flags }`.
- **Logging**: through `exec.log` and `exec.step`.
- **Its answer**: in natural language, the outcome first, a fact a line, a failure thrown.
