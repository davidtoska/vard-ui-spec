# Why it is like this

Short reasons for choices that are easy to question, so that they are not made again by accident. Reasons for the format itself belong in [vard-ui-format](https://github.com/davidtoska/vard-ui-format).

## The language

- **An interface says nothing about access.** The service decides who may read and change what, for every request. A screen with a mistake in it can show a button that gives an error, and never a row the caller may not see. There is no `hidden`, and no condition on a role.
- **The names of the service are a file, written by `vard-ui types`.** The editor can then suggest `"task.list"` and its fields without a generator, and the package only needs the vard/1 document. The file is written again when the service changes, and never edited.
- **The validator is the authority, and the types are a help.** `field("titel")` is not marked in the editor, since a value does not know where it is used. `vard-ui build` finds it, and says what could have been written.
- **Screens are written as trees, and stored as a flat list.** A tree is what a person thinks in. A flat list with ids is what a tool can point into, and what an error can name: `/screens/project/components/task_list_list`.
- **Ids are made from what a component is**, such as `task_list_list` for the list of `task.list`, and not from where it is. Moving a component then leaves its id alone. A group has nothing to be named from, and should be given an `id` when the document is compared over time.
- **Nothing is written twice.** Types, limits, enum values and required inputs are in the service. A label that is left out is made from the name.
- **Four places a value can come from:** `param`, `field`, `output` and `fixed`. There are no expressions, so a document can be read without running anything.
- **`after`, and not `then`.** An object with a key named `then` looks like a promise to JavaScript, and to the tools that check it.
- **Unknown keys follow along.** `compile` passes them on, so that the validator of the format rejects a misspelled `colums` instead of a screen quietly missing its columns.
- **No key for mobile or desktop.** A mobile app is another client of the service, with a document of its own. How a screen fits a narrow window is for the renderer.
- **No code, markup or CSS.** Choices about the look are few and have names. A document then shows the same in every renderer, and cannot carry a script.

## The package

- **No rendering here.** A renderer only needs the document, and should work the same however the document was written.
- **Two dependencies:** vard-ui-format, and vard-format which it builds on.
- **Every example in the documentation is compiled by the tests**, and the example interface must give exactly the document that is stored beside it.
