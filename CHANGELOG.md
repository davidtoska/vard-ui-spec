# Changelog

vard-ui-spec and vard-ui-format always have the same version.

## 0.1.0 (2027-01-01)

The first version.

- `interfaceFor<Service>(service)` gives `define`, `list`, `detail`, `form`, `action` and `options`, with the names of one service known to the editor.
- `group`, `text`, `link` and `screen`, and the four values `param`, `field`, `output` and `fixed`.
- `compile` turns the trees into the flat list of components of vard-ui/1. Ids are made from what a component is.
- `vard-ui types` writes the names of a service, for one client or for all.
- `vard-ui build` and `vard-ui check`, with `--check` and `--json`.

### Since the first draft

- `--json` also has the form `{ valid, errors, warnings }` for two screens or two components with one name, with the code `NOT_COMPILED`.
- `vard-ui check` no longer says that nothing was written.
- The guide says what a needed param, a relation to many, a `detail`, `options` with params and an id given by hand mean, and that `service.ts` has names and no types.
- `docs/decisions.md`, `docs/roadmap.md` and `docs/releasing.md`, a linter, and a CI of its own.

### Open questions

1. **Ids of groups.** A group without an `id` is `group`, `group_2` and so on, so its id changes when another is put before it.
2. **Values checked in the editor.** `field("titel")` is found by the validator, not by the editor, since a value does not know where it is used.
3. **Names of screens** in `open`, `after` and `link` are checked by the validator, not by the editor.
4. **Types in `service.ts`.** It has names only, so the type of a param and whether an input is needed are read from `vard.json`.
5. **`vard-ui diff`**: what a change to an interface means, as `vard diff` does for a service.
