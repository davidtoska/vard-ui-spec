# Changelog

vard-ui-spec and vard-ui-format always have the same version.

## 0.3.0 (2027-01-02)

What twenty applications needed and an interface could not say, and what the first round of interfaces written by AI met on the way. The [changelog of vard-ui-format](https://github.com/davidtoska/vard-ui-format/blob/main/CHANGELOG.md) says what each part means, and how the screens now follow what the service says the user can use.

**Run `vard-ui types` again.** `service.ts` has `errors` for every command, and `choice_sets`. The one from 0.2.0 is not accepted: the editor says what is missing.

### New in the language

| Written | What it is |
|---|---|
| `me`, `today` | Values: the id of who is signed in, and the day in the time zone of the service. They can be used everywhere, also as the `initial` of a filter |
| `ui.choiceSet("label")` | A component: the user adds, changes, archives and brings back the options of a choice set. It takes an `id`, and nothing else. Its id is made as `label_choice_set` |
| `errors: { TaskDone: { en: "...", nb: "..." } }` in `ui.define` | What the user reads when a command stops with a code it declares. The editor knows the codes |
| `interface: { name: { en: "Tasks", nb: "Oppgaver" } }` | The name is a text, as a title is. A string means what it did |
| `label: ["sku", "name"]` in `ui.options` | Two or three fields that are shown after each other. Each is checked against the fields of the view |
| `title` in `ui.list` and `ui.detail` | A heading above it. A group with a title works as before |
| `help` on a filter | A text that explains it, as on a form field |
| A filter without `initial`, for a param the view needs | The list waits for the user, and shows what to choose. Before, it was `MISSING_PARAM` |

- **Totals are fields.** The totals of a view, and those of an include with empty `fields`, such as `tasks.count`, are among the `fields` in `service.ts`. Groups that an include gives are in `relations`, with their totals.
- **Who can use what is not written.** Every button is written, in one interface, and the screens leave out what the service would refuse. `roles`, `hidden` and other guesses are told so.
- **Lists written with `as const`.** Every list that the language reads is `readonly` in the types, so columns that several lists share can be written with `as const`, and need not be spread: `columns: taskColumns`. This holds for `columns`, `fields`, `filters`, `sort`, `rows`, `rowActions`, `actions`, the `label` of `ui.options`, the children of a `group`, and `languages`, `navigation` and `screens`. Code that changes such a list through one of the types, such as `.screens.push(...)` on an `Interface`, no longer compiles: make a new list. Nothing is different when it runs.
- `api.txt` has these additions, and the lists that are `readonly`. Two types are wider: `label` of `Options` can be a list, and `name` of the interface an object. Code that reads them as a string must be changed. `ServiceNames` needs `errors` and `choice_sets`.

**Two kinds of interface that built in 0.2.0 are now refused.**

1. **A key that a function writes itself.** `ui.list(..., { row_actions: [...] })`, with `row_actions` written alone and no `rowActions` beside it, gave a valid document in 0.2.0, and 0.2.0 said so in its changelog. `vard-ui build` now answers `NOT_COMPILED`, and `compile` throws: write `rowActions`. The same holds for the other keys of this kind, such as a `view` or a `type` in the object a function takes: see `compile` below. The types never accepted any of them, so only an interface written without them, or past them, is hit.
2. **A filter without `options`, on a param with a choice set that does not list the client.** `vard-ui build` now answers `NOT_FOR_CLIENT`, as it does for a form field. Such a filter could never show its choices. The types accept it, so only the build finds it. Add the client to the `clients` of the choice set in the service, or take the filter away.

Every other interface that was valid in 0.2.0 is still valid, and gives the document it gave before.

### The command

- **`vard-ui build` without `--out` checks the interface, and writes nothing.** `vard-ui build interface.vard-ui.ts --service vard.json --json` is the command of the guide, and it answered `build needs --out.` With a valid interface it says `Valid. Nothing was written: there is no --out.` on stderr, and the exit code is 0. `--check` compares with the file of `--out`, so `--check` without `--out` is wrong use: `build --check needs --out.`, with the exit code 2.
- **A file that cannot be loaded is told with the place.** A missing comma, or a name that is not defined, gave `Cannot load interface.vard-ui.ts: bookz is not defined`. Under it is now `at`, the file and the line, also when the path has a parenthesis. The exit code is 2, as before.
- **`vard-ui build` names a key as the language writes it.** `"colums" cannot be written here. Use: id, params, title, filters, columns, sort, layout, density, open, rowActions, empty.` Before, the list had `type`, `view` and `row_actions`, which no one writes. A screen is told `show`, and not `root` and `components`. `vard-ui check` reads a document, and names what the document has. So does `vard-ui build` for a key of the language in a component written by hand: `rowActions` in `{ type: "list", ... }` is told `row_actions`.
- `fixed(undefined)` is told `A value is written with param(...), field(...), output(...), me, today or fixed(...), and fixed(...) needs a value.` Before, it named a key `value`.
- A variable that does not exist, in a value written by hand, is told `Write me for who is signed in, or today for the day.`
- An `id` that is not a name gives one error, at the component. Before, there was one more at the place that points at it. A name that is wrong at another place, such as a param of the screen, is still told, also when it is the same as the id. No screens gives one error too, and nothing about `start`.
- **`NOT_COMPILED` has a path**, such as `/screens/projects/components/project_list_list`, also with `--json`. Without `--json` it is printed as every other error, with the code and the path, and with `1 error(s). Nothing was written.`

### `compile`

- **A key that a function writes itself is refused.** `ui.list(..., { row_actions: [...] })` is told `The list of "project.list" was given the key "row_actions". Write rowActions.` In 0.2.0 `row_actions` alone followed along and built, and beside `rowActions` one of the two was lost without a word. Now both are refused, so this breaks an interface that wrote `row_actions` alone. The same holds for a `view`, a `command` or a `type` in the object a function takes, for `root` and `components` of a screen, and for the others a function sets: before, they took the place of what the function was called with.
- The errors of `compile` have a `path`: the screen, and the component when it has an id.
- **`__proto__` as the name of a screen, an `id` or a key of a component is in the document.** Before, it was lost without a word. It is never a valid name, and the validator now says so. Names that every object in JavaScript has and that are valid, such as `constructor` and `toString`, are tested in the places a name can stand. One thing is left, and only in the editor: when a param, an input or a value of an enum has such a name, leaving it out of `params`, `values` or `enums` is marked as an error. The build takes it.

### The documentation

- New in the guide: headings, a list that waits for the user, what to do instead of a month, what the user can use, texts for errors, `me` and `today`, reports and totals, `choiceSet`, labels of several fields, and what is sent for an empty field, an empty filter, a list and a default. The table of what cannot be written says what to do instead.
- That table has everything that the format leaves out on purpose, with a link to [the reasons](https://github.com/davidtoska/vard-ui-format/blob/main/docs/left-out.md): also a time zone for the screens, rows as columns, a total that follows the filters of a list, values of related rows in one column, and a form that starts with the rows of a relation. The section about `form` says how such a form can remove stored rows, and what to write instead.
- The example has a list of what is due today for the user who is signed in, a report, a number for each project, a screen for the labels, and texts for two errors. Its service has a time zone, start options, totals and two errors with a `when`, and its inputs and params say what they refer to with `f.ref`.
- The guide has the command that checks without writing, and a table of what the editor checks and what only the build checks: the names in `field(...)`, `param(...)` and `output(...)`, the types of values, and every name of a screen are for the build.
- It says that `MISSING_TEXT` is an error, and names `UNREACHABLE_SCREEN`.
- New in it: the values of `tone` and `emphasis`, that `sort` is a fixed order, how a `bool`, a `decimal` and a list are filled in as filters, what a `null` does to a link, an action and a field, how the language is chosen, that a file needs the `id` of its row to be downloaded, and that a view for `options` should be small.
- `docs/decisions.md` says why a key given twice is refused, why an object written by hand is accepted, and why `build` and `check` word a key differently.

### The open questions, answered

- **Today, the user who is signed in, and the total of a list** are in the language, see above. The questions of the format are answered in the changelog of vard-ui-format.
- **A file column without `id`** is now the warning `NO_DOWNLOAD`.

### Open questions

1. **Names checked in the editor.** Typing `field(...)`, `param(...)`, `output(...)` and the names of screens needs other exported types, and a person to approve them. It is 2 and 3 of the questions of 0.2.0.
2. **The message of the types for `rows`** on a view without a relation to many rows is `not assignable to type 'never'`. A better one needs another type for `Rows`.
3. **`errors` in the editor, for a client whose commands declare none.** Every code is then accepted by the types, as every enum is in `enums` for a service without one. `vard-ui build` says `UNKNOWN_ERROR`.

## 0.2.0 (2027-01-01)

For vard-ui/1 as it is in vard-ui-format after 0.1.0: filters with more than a name, rows of a relation to many in a detail, and a form that asks first. The language got no new function. Two types are new, `Filter` and `Rows`.

**Run `vard-ui types` again.** `service.ts` has a new key for every view, and the one from 0.1.0 is not accepted: the editor says that `relations` is missing.

### The language

- **A filter can be more than a name.** An item of `filters` is the name of a param, as before, or an object with `param`, and an optional `label`, `initial` and `options`. It is written as a form field is, with `ui.options` for the rows to choose from. `param` is checked against the params of the view.
- A param the view needs can be a filter, when the filter has `initial`.
- **`rows` of a detail** shows the rows that the view brings along through an include of a relation to many rows: `relation`, `columns`, and an optional `title` and `empty`. `relation` is checked against the relations of the view, and `columns` against the fields of their rows. The columns are written as those of a list: a name, or a name with a label.
- **`confirm` of a form**, as an action has.
- `ServiceNames` has `relations` for each view, and `ui.options` is for a form field or a filter.

### The command

- **`vard-ui types` writes the relations of each view**: for each include of a relation to many rows, its name and the fields of one of its rows. A view without one has `relations: {}`.
- **A command only takes its own options.** `vard-ui check` with `--out`, and `vard-ui types` with `--json`, is wrong use with the exit code 2. Before, the option was passed by.
- `--help` explains every option, says which command takes which, how to read the path of an error, and that `vard-ui build` does not check types.
- `vard-ui types` says how many errors the service has, and that nothing was written.

### `compile`

- Something that is not a component where one must be, such as `undefined`, a string or what `ui.options` gave, is refused with the screen and the place: `In the screen "order", an item of children of the group is not a component, but nothing.` Before, it stopped with an error of JavaScript, or became a component without a meaning. `vard-ui build` reports it as `NOT_COMPILED`.
- `columns`, `fields`, `sort` or `rows` that is left out, or is not a list, is passed on as it is, so that the validator says what is wrong. Before, `ui.list("x", {})` stopped with an error of JavaScript when the editor was not there to mark it.

- `rowActions` written as `row_actions`, the name it has in the document, follows along. Before, it was lost without a word.

### The package

- The whole of `examples/tasks`, and `test/fixtures`, are in the package, so that the links of the guide lead somewhere where it is installed.

### The documentation

- The guide has filters, `rows` and `confirm`, each key of a list, and more mistakes with their answers. It no longer says that a filter has no label, that a needed param cannot be a filter, that rows of a relation cannot be shown, or that a form cannot empty a stored value.
- The guide says what is sent when a field is emptied, and that a field starts with the default of its input, as chapter 3 of vard-ui/1 now does.
- `README.md` has every option of the command, and `docs/decisions.md` says why a filter is written as a field, and why `rows` is typed from `service.ts`.
- The example has a filter with a label and a first value, and a form that asks first. `test/fixtures/orders.vard.ts` is a service where a view brings rows along, for the tests and for the guide.

### Open questions

1. **Ids of groups.** A group without an `id` is `group`, `group_2` and so on, so its id changes when another is put before it.
2. **Values checked in the editor.** `field("titel")` is found by the validator, not by the editor, since a value does not know where it is used. So is `field(...)` as the `initial` of a filter, which has no row.
3. **Names of screens** in `open`, `after` and `link` are checked by the validator, not by the editor.
4. **Types in `service.ts`.** It has names only, so the type of a param and whether an input is needed are read from `vard.json`. The type of the `value` of `options` is not checked against the input or the param in the editor either.
5. **`vard-ui diff`**: what a change to an interface means, as `vard diff` does for a service.
6. **The example has no rows.** Its service has no view with an include of a relation to many rows, so `rows`, and a filter with `options` that is not for a needed param, are only in `test/fixtures/orders.vard.ts`. The example service could get one, or there could be a second example.
7. **A `service.ts` that is out of date** gives a long type error at `interfaceFor<Service>`. The file has no mark of the version that wrote it.
8. **`vard-ui build` does not check types.** Someone without an editor, such as an AI, only meets the validator. Its answers are as good, but come one build later.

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
