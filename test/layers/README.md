# test/layers/

The tests of `layers`.

## Tests

- **modulesOf**: the root's workspaces with a package.json, by the name they are imported by, else their folder's.
- **modulesIn**: the <org>/<module> folders with a package.json, by name, else their folder's; node_modules/ not among them.
- **skipModule**: its git store and node_modules/ anywhere; a record/ and a log at its top only.
- **skipThirdParty**: its tests and .bin left out, the prebuilds of the platforms given only.
- **platformsOf**: the root's assemble.platforms.
