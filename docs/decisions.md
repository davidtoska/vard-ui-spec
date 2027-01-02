# Why it is like this

Short reasons for choices that are easy to question, so that they are not made again by accident. Reasons for the format itself belong in [vard-ui-format](https://github.com/davidtoska/vard-ui-format).

## The language

- **An interface says nothing about access.** The service decides who may read and change what, for every request. A screen with a mistake in it can show a button that gives an error, and never a row the caller may not see. There is no `hidden`, and no condition on a role.
- **The names of the service are a file, written by `vard-ui types`.** The editor can then suggest `"task.list"` and its fields without a generator, and the package only needs the vard/1 document. The file is written again when the service changes, and never edited.
- **The validator is the authority, and the types are a help.** `field("titel")` is not marked in the editor, since a value does not know where it is used. `vard-ui build` finds it, and says what could have been written.
- **Screens are written as trees, and stored as a flat list.** A tree is what a person thinks in. A flat list with ids is what a tool can point into, and what an error can name: `/screens/project/components/task_list_list`.
- **Ids are made from what a component is**, such as `task_list_list` for the list of `task.list`, and not from where it is. Moving a component then leaves its id alone. A group has nothing to be named from, and should be given an `id` when the document is compared over time.
- **Nothing is written twice.** Types, limits, enum values and required inputs are in the service. A label that is left out is made from the name.
- **A filter is written as a form field is.** A name alone, or an object with the name and `label`, `initial` and `options`, with `ui.options` for both. A writer who knows fields can guess filters, and the language got no new word for them. The name is `param` where a field has `input`, since that is what each of them is in the service. A filter has no `help`, because the format has none.
- **`initial` of a filter takes every value in the editor**, also `field(...)`, which it cannot use. A value does not know where it is used, here as everywhere else, and narrower types for `param` and `fixed` would be a second way to say the same. The validator answers with `ROW_NEEDED`.
- **`rows` is typed from `service.ts`.** The file has, for each view, the relations to many rows it brings along, and the fields of one of their rows. The editor can then suggest `"lines"` and `"product.name"`, and a view without such an include cannot be given `rows` at all. They are names, as everything else in the file: it still says nothing about types, and nothing about access. A relation to one row is not there, since its fields are fields of the row.
- **Every view has `relations` in `service.ts`, also when it is `{}`.** One form for every view is easier to read, and to write types against, than a key that is sometimes there. A `service.ts` from 0.1.0 is therefore not accepted, and is written again.
- **`rows` is an object in a list, and not a component.** The rows have no view, no actions and no id, and nothing can point at them. A table that needs any of that is a `list`.
- **Four places a value can come from:** `param`, `field`, `output` and `fixed`. There are no expressions, so a document can be read without running anything.
- **`after`, and not `then`.** An object with a key named `then` looks like a promise to JavaScript, and to the tools that check it.
- **Unknown keys follow along.** `compile` passes them on, so that the validator of the format rejects a misspelled `colums` instead of a screen quietly missing its columns. A list that is left out follows along in the same way, and the validator says that it is missing.
- **`compile` refuses only what a document cannot hold:** two screens with one name, two components with one id, something that is not a component where one must be, and a key given twice. Everything else is for the validator, so that there is one place that decides what is right.
- **A key that a function writes itself is refused, and not passed on.** `row_actions` beside `rowActions`, a `view` beside the view, or a `type`: the document can hold one of the two, and the validator would never see the other. The name of the document alone is refused too, so that there is one way to write a key. An unknown key is another matter, and still follows along.
- **A component written by hand is accepted.** `{ type: "text", text: "Hello" }` is what `text("Hello")` gives, and `{ value: "x" }` is what `fixed("x")` gives. The document is the same, and the validator checks it the same, so nothing is lost and nothing gets past. Telling them apart would need a mark on every object that a function made, for no safer document.
- **`vard-ui build` speaks the language, and `vard-ui check` the format.** The validator names keys as the document has them. The build knows both, and names `rowActions` and `show`, and leaves out `type` and `view`, which no one writes. A key of the language in a component written by hand is told as the document has it, since that object holds the keys of the document. Only messages change, and an error that says the same twice is told once. The document, the codes and the paths are those of the format.
- **No key for mobile or desktop.** A mobile app is another client of the service, with a document of its own. How a screen fits a narrow window is for the renderer.
- **No code, markup or CSS.** Choices about the look are few and have names. A document then shows the same in every renderer, and cannot carry a script.

## The package

- **No rendering here.** A renderer only needs the document, and should work the same however the document was written.
- **Two dependencies:** vard-ui-format, and vard-format which it builds on.
- **`vard-ui build` without `--out` only checks.** Writing an interface is a loop of building and reading errors, and it should not need a file to write to. `--check` compares with the file of `--out`, and without one there is nothing to compare, so `--check` without `--out` is wrong use.
- **A command only takes its own options.** `vard-ui check` with `--out` is wrong use, and not an option that is passed by in silence. Someone who gave it expected it to do something.
- **`vard-ui build` does not check types.** It runs the file as Node.js does, which leaves the types out. The validator checks every name against the service anyway, so the build is right without them, and the package needs no compiler where it is used.
- **Every example in the documentation is compiled by the tests**, and the example interface must give exactly the document that is stored beside it.
