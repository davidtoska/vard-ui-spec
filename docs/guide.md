# The guide

Everything in the language, in the order you need it. The examples use the service in [`examples/tasks`](../examples/tasks/service.vard.ts), and `ui` is `interfaceFor<Service>(service)`. One example, for [`rows`](#rows), needs a service of another kind, and says so.

## The interface

```ts
ui.define({
  interface: { id: "tasks_web", name: "Tasks", version: "1.0.0" },
  client: "web",
  languages: ["en", "nb"],
  start: "projects",
  navigation: [{ screen: "projects", label: { en: "Projects", nb: "Prosjekter" }, icon: "folder" }],
  enums: { TaskStatus: { todo: { en: "To do", nb: "Ikke startet" }, done: "Done" } },
  screens: [screen("projects", { title: "Projects", show: text("Nothing yet.") })],
});
```

| Key | Meaning |
|---|---|
| `interface` | The `id`, `name` and `version` of the interface itself |
| `client` | The client of the service that this interface is. One interface is one client |
| `languages` | The languages of the texts. Default `["en"]` |
| `start` | The first screen. Default: the first in `screens` |
| `navigation` | The menu. Only screens without params can be in it |
| `enums` | Labels for the values of enums. A value without one is shown as it is written |
| `screens` | The screens |

Export it as the default of the file. `compile(...)` turns it into the document, and `vard-ui build` does that for you.

## Texts

A text is a string, or one string for each language. A string alone is used in every language.

```ts
text("Nothing yet.");
text({ en: "Nothing yet.", nb: "Ingenting ennå." });
```

Every text must be there in the first language of `languages`. An object without it is the error `MISSING_TEXT`, and nothing is built. An object that lacks one of the other languages is the warning `MISSING_TRANSLATION`, and the first language is shown instead.

The renderer shows the language in `languages` that fits the user best, and the first when none does. The format does not say how the user changes the language: that is up to the renderer, and a document cannot say it.

A label you leave out is made from the name: the column `due_on` gets `Due on`, and `assignee.name` gets `Assignee name`. Write a label when that is not good enough.

## Screens

```ts
screen("project", {
  title: "Tasks",
  params: { project_id: "uuid" },
  show: text("One component. Use group for more."),
});
```

A screen shows one component. `params` are the values the screen is opened with, and their types: `uuid`, `string`, `int`, `bool`, `date`, `timestamp`, `email` or an enum of the service, by its name, such as `"TaskStatus"`.

## Values

A value says where something comes from.

| Write | Is | Can be used |
|---|---|---|
| `param("project_id")` | A param of the screen | Everywhere in the screen |
| `field("id")` | A field of the row | In `open` and `rowActions` of a list, and in `actions` of a detail. Never in a filter, and never a field of `rows` |
| `output("task_id")` | A field of the output of the command | In the params of `after` |
| `fixed("done")` | A fixed value | Everywhere |

A value must have the type of what it is given to. `field("title")` cannot be given to a `uuid`.

The editor does not check a value. `field("titel")`, `param("nothing")`, `output("id")` and `fixed("7")` for an `int` are all accepted by the types, since a value does not know where it is used. `vard-ui build` checks each of them: the name, the type, and whether the value can stand where it is. See [What the editor checks, and what only the build checks](#what-the-editor-checks-and-what-only-the-build-checks).

A value can turn out to be `null` when the screen runs, such as `field("assignee_id")` of a task without an assignee:

- A way to another screen with a `null` for one of its params is not offered: a link with it is not shown.
- An action or a form with a `null` in `values`, for an input that does not take `null`, is shown and cannot be used.
- An `initial` that is `null` gives an empty field.

A way to another screen is the name of the screen, and a value for each of its params:

```ts
link("The project", { screen: "project", params: { project_id: param("project_id") } });
```

## list

The rows of a view.

```ts
ui.list("task.list", {
  params: { project_id: param("project_id") },
  filters: [{ param: "status", label: "Show", initial: fixed("todo") }],
  columns: ["title", "status", { field: "assignee.name", label: "Assignee" }],
  sort: ["due_on", { field: "title", dir: "desc" }],
  layout: "table",
  density: "compact",
  open: { screen: "task", params: { task_id: field("id") } },
  rowActions: [
    ui.action("task.setStatus", {
      label: "Done",
      values: { task_id: field("id"), expected_version: field("version"), status: fixed("done") },
    }),
  ],
  empty: "No tasks here.",
});
```

- `params` gives values to params of the view. Every param the view needs must have one, or be a [filter](#filters) that starts with a value.
- `filters` are the params the user may set. A param is in `params` or in `filters`, never in both.
- `columns` are fields the view returns. `assignee.name` is a field of a row the view brings along. Rows of a relation to many, such as the lines of an order, are not fields of the row: a detail shows them with [`rows`](#rows).
- `sort` is the order the list asks the view for. It is fixed: it is not a list of columns the user can sort by. It can only name fields in the `sort_by` of the view. A renderer may let the user sort by the other fields in `sort_by`, and a document cannot ask for that or stop it.
- `layout` is `"table"` (default) or `"cards"`, and `density` is `"normal"` (default) or `"compact"`.
- `open` is where a row leads, and `rowActions` are forms, actions and links shown with each row. Both can read the row with `field(...)`. In the document, and in the path of an error, `rowActions` is `row_actions`. Write `rowActions`: the build refuses `row_actions` in the TypeScript file.
- How a field is shown follows its type in the service: a `bool` as yes or no, an enum as the label of its value, a list as its values after each other, and `null` as nothing. A `file` field is shown as the name of the file, with a way to download it when the row has its `id`. So a view that returns a file must return `id` too, or the name is only a text. The same holds in a detail, and in `rows`, where the row is the related row: its include must have `id` among its fields.
- The list offers the next page by itself, as long as the view has more rows.

### Filters

A filter is written as a form field is: a name alone, or an object with the name and more.

```ts
ui.list("task.list", {
  filters: [
    "status",
    {
      param: "project_id",
      label: { en: "Project", nb: "Prosjekt" },
      initial: param("project_id"),
      options: ui.options("project.list", { value: "id", label: "name" }),
    },
  ],
  columns: ["title"],
});
```

| Key | Meaning |
|---|---|
| `param` | The param of the view |
| `label` | A text. Without it the label is made from the name: `Project id` |
| `initial` | The value the filter starts with: `param(...)` of the screen, or `fixed(...)`. Never `field(...)` or `output(...)`: a filter is there before any row and any command |
| `options` | Lets the user choose among the rows of a view, made by `ui.options` as for a form field. `value` must have the type of the param |

- How a filter is filled in follows the type of the param, as a form field follows its input: an enum is one of its values, a `date` is a date field, a number is a number field, and a `decimal` is sent as text. A param that is a list is filled in as values that can be added and removed.
- A `bool` is a switch, or one of three choices when it may be `null`. A `bool` that may be left out is not sent until the user sets it, so a filter for such a param has three states: not set, yes and no. It is not a plain switch with two. How the three are drawn is up to the renderer.
- A filter the user left empty is not sent. A filter with `initial` is sent from the first request.
- A param the view needs can be a filter only when it has `initial`. The user can change such a filter, and cannot empty it. Here the list starts with the project the screen was opened with, and the user may choose another.
- A `uuid` param needs `options`, or the user would have to type the id. The validator warns with `NO_OPTIONS`.
- A filter has no `help`, and cannot depend on another filter.

## detail

The first row of a view, with a label for each field. It needs a view that a param narrows to one row, such as `task.get` with `task_id`. Without such a view, put the forms and actions in `rowActions` of a list.

```ts
ui.detail("task.get", {
  params: { task_id: param("task_id") },
  fields: ["title", "status", { field: "assignee.name", label: "Assignee" }],
  actions: [
    ui.action("task.delete", {
      label: "Delete",
      values: { task_id: field("id") },
      confirm: "Delete this task?",
      emphasis: "danger",
      after: "back",
    }),
  ],
  missing: "This task is gone.",
});
```

`actions` are forms, actions and links shown with the row. They can read it with `field(...)`.

### rows

A view can bring along the rows of a relation to many rows, such as the lines of an order. `rows` shows them as tables under the fields, one for each relation.

The tasks service has no such view, so this example is for another service: [`test/fixtures/orders.vard.ts`](../test/fixtures/orders.vard.ts), where the view `order.get` includes the relation `lines`, and each line brings its product along. `Orders` and `orders` are the `Service` and `service` that `vard-ui types` wrote for it.

```ts
const shop = interfaceFor<Orders>(orders);

shop.detail("order.get", {
  params: { order_id: param("order_id") },
  fields: ["number", { field: "customer.name", label: "Customer" }],
  rows: [
    {
      relation: "lines",
      title: "Lines",
      columns: [{ field: "product.name", label: "Product" }, "quantity"],
      empty: "No lines yet.",
    },
  ],
});
```

| Key | Meaning |
|---|---|
| `relation` | An include of the view that is a relation to many rows. Each can be named once |
| `title` | A text above the rows |
| `columns` | Fields of the related rows, written as the `columns` of a list. Needed |
| `empty` | The text when there are no rows |

`service.ts` has the relations of each view, with the fields of one of their rows, so the editor suggests both:

```
"order.get": { params: "order_id"; fields: "id" | "number" | "placed_at" | "customer.name"; sort: never; relations: { "lines": "quantity" | "product.name" } };
```

- Only a relation to many rows of the row itself is in `relations`. `customer` is a relation to one row, so `customer.name` is among the `fields`. A view without such an include has `relations: {}`, and its detail cannot have `rows`: add the include to the view in the service.
- `columns` are fields of one related row, by their path in it: `quantity`, and `product.name` for what the include itself brings along. A field of the order, such as `number`, is not one of them.
- All the rows the view returned are shown, in the order the view gave them. The view decides how many there are, and in which order.
- The rows are only shown. There are no pages, no filters, no order to choose, no `open` and no actions on them, and `field(...)` cannot read them. A table that needs any of that is a `list` with a view of its own, on a screen the row leads to.

## form

A command with fields the user fills in.

```ts
ui.form("task.create", {
  title: "New task",
  fields: [
    "title",
    { input: "due_on", label: "Due", help: "Leave it empty when there is no date." },
    { input: "assignee_id", options: ui.options("user.list", { value: "id", label: "name" }) },
    "label_id",
  ],
  values: { project_id: param("project_id") },
  submit: "Add",
  confirm: "Add the task?",
  emphasis: "primary",
  after: { screen: "task", params: { task_id: output("task_id") } },
});
```

- `fields` are the inputs the user fills in. The type of each, its limits and whether it may be left out come from the command.
- `values` are the inputs the user does not fill in. Every input the command needs must be in one of the two.
- `options` lets the user choose among the rows of a view. `value` is the field that is sent. A view with params gets them as in a list: `ui.options("task.list", { value: "id", label: "title", params: { project_id: param("project_id") } })`. They cannot come from another field of the form.
- `initial` is what a field starts with: `field(...)` of the row, `param(...)` or `fixed(...)`. Without it, a field starts with the `default` of its input, when the input has one.
- An input that may be left out is left out when the field is empty. A field that started with a value from `initial`, and that the user emptied, is sent as `null` when the input may be `null`. That is how a form empties a value that is stored.
- `submit` is the text of the button, and `confirm` is a text the user must agree to before the command runs, as in an action. Use it for what cannot be undone.
- A form needs at least one field. A command where the user fills in nothing is an `action`.
- An input with a choice set, such as `label_id`, offers the options of the set by itself.
- A file input is a field. The user uploads the file. Nothing can be given to it in `values` or `initial`.
- A view that gives `options` should return few rows. The renderer must let the user reach every row, and the format does not say how: with a search, with pages, or by reading everything. The renderer of vard-app reads every page of the view before it shows the choices. There is no key for a limit, and none for a search.

A form that changes a row starts with the values of the row. Put it in the `actions` of a detail, and give each field its `initial`:

```ts
ui.detail("task.get", {
  params: { task_id: param("task_id") },
  fields: ["title"],
  actions: [
    ui.form("task.update", {
      fields: [
        { input: "title", initial: field("title") },
        { input: "due_on", initial: field("due_on") },
        { input: "assignee_id", initial: field("assignee_id"), options: ui.options("user.list", { value: "id", label: "name" }) },
      ],
      values: { task_id: field("id"), expected_version: field("version") },
    }),
  ],
});
```

## action

A command as one button. Every input the command needs is in `values`.

```ts
ui.action("task.delete", {
  label: "Delete",
  icon: "delete",
  values: { task_id: param("task_id") },
  confirm: "Delete this task?",
  emphasis: "danger",
  after: "back",
});
```

`after` says what follows when the command went well: `"stay"` (default), `"back"`, or a way to another screen.

`emphasis` of an action and of a form is `"normal"` (default), `"primary"` or `"danger"`. There are no other values: a colour is not one.

## group, text and link

```ts
group(
  [
    group([text("The first tab.")], { title: "About" }),
    group([text("The second tab.", { tone: "muted" })], { title: "File" }),
  ],
  { layout: "tabs" },
);
link("All projects", { screen: "projects" }, { icon: "back" });
```

A group shows its children as a `stack` (default), in `columns`, or as `tabs`. A tab is a group with a `title`.

`tone` of a text is `"normal"` (default), `"muted"` or `"warning"`. There are no other values. `"danger"` is a value of `emphasis`, and not of `tone`.

The icons are `add`, `archive`, `back`, `calendar`, `check`, `close`, `delete`, `download`, `edit`, `file`, `filter`, `folder`, `forward`, `home`, `info`, `link`, `list`, `lock`, `mail`, `more`, `phone`, `refresh`, `search`, `settings`, `star`, `time`, `upload`, `user`, `users` and `warning`.

## Ids

Every component gets an id in the document. It is made from what the component is: the list of `task.list` is `task_list_list`, and the form of `task.create` is `task_create_form`. A second one of the same kind gets `_2`. Give `id` to choose it yourself, for a component whose id should stay the same when others are added. Two components of a screen cannot be given the same `id`, and a component that is given the id another would have made for itself takes it, so that the other gets `_2`:

```ts
group([text("Hello")], { id: "page" });
```

## What cannot be written

These are not in the language, and not in the format. Do not look for a way around them.

| Not there | Because |
|---|---|
| Who may see a screen or a button | The service decides, for every request. A button the caller may not use gives the error of the service |
| The type, the limits or the default of an input | The command has them |
| Conditions, such as a field shown only when another is set | A document has no code |
| Colours, sizes, CSS and HTML | The renderer has them. Use `emphasis`, `tone`, `layout` and `density` |
| A new kind of component | The list is closed, so that every renderer can show every document |
| A value for now or today, or for the user who is signed in | A value is a param, a field, an output or fixed. It is an open question of the format |
| A title with a value in it, the total of a list, or options that depend on another field | Open questions of the format too. Say that you needed it, as described in [Reporting what was in the way](#reporting-what-was-in-the-way) |

## Mistakes that are easy to make

| Mistake | The validator says | Do this |
|---|---|---|
| A command with `check_version`, without the version | `MISSING_INPUT`: the command needs `expected_version` | `expected_version: field("version")`, and let the view return `version` |
| `field(...)` in a form beside a detail | `ROW_NEEDED` | Put the form in `actions` of the detail, or use `param(...)` |
| A column the view does not return | `UNKNOWN_FIELD` | Add the field to the view in the service. An interface cannot ask for more than the view gives |
| Rows of a relation to many as a field, such as `lines.quantity` | `UNKNOWN_FIELD`: it is a relation to many rows | Show them with `rows` of a detail |
| `rows` of a relation the view does not include, or of a relation to one row | `UNKNOWN_RELATION`, with the relations the view has | Add the include to the view in the service. The fields of a relation to one row go in `fields` |
| A relation in two items of `rows` | `RELATION_TWICE` | One table for each relation |
| A screen with params in `navigation` | `MISSING_PARAM` | Lead to it from a row or a link |
| A `uuid` input as a plain field, or a `uuid` param as a plain filter | The warning `NO_OPTIONS` | Give it `options`. An input can instead get a value in `values`, and a param in `params` |
| A fixed value of the wrong type, such as `fixed("1")` for an `int` | `WRONG_VALUE` | `fixed(1)` |
| A param the view needs, in `filters` without `initial` | `MISSING_PARAM` | Give it a value in `params`, or give the filter `initial` |
| A param in `filters` twice, or in `filters` and in `params` | `PARAM_TWICE` | Keep one of them |
| `field(...)` as the `initial` of a filter | `ROW_NEEDED` | `param(...)` or `fixed(...)`. A filter has no row |
| A form without fields | `SCHEMA`: `fields` must not be empty | Use an `action` |
| A string, `undefined` or `ui.options(...)` where a component goes | `vard-ui build` stops with `In the screen ... is not a component` | Give it a component. To leave one out, leave it out of the list |
| A text without the first language | The error `MISSING_TEXT`. Nothing is built | Write it in the first language of `languages` |
| A text without one of the other languages | The warning `MISSING_TRANSLATION` | Write it in every language of `languages` |
| A screen that nothing leads to: it is not the first, and no menu, row, link or `after` names it | The warning `UNREACHABLE_SCREEN`: `Nothing leads to the screen "book".` | Lead to it, or remove it. It is only reported when there are no errors |
| `row_actions`, as the document has it, or a `view`, a `command` or a `type` in the object a function takes | `vard-ui build` stops with `... was given the key "row_actions". Write rowActions.` | Write the key as this guide does. Nothing is built, so neither of two spellings is lost |
| A mistake in the TypeScript itself, such as a missing comma or a name that is not defined | `Cannot load interface.vard-ui.ts: ...`, and under it `at`, the file and the line | Fix the line. The exit code is 2, and `--json` prints nothing |
| A key that does not exist | `SCHEMA` or `UNKNOWN_KEY`. Errors of the structure come alone, before every other | Fix them first, and build again |

## Writing with an AI

The language is made so that an AI can write an interface, and so that a wrong one is found before it is shown. Give the AI this page, `service.ts` and the [example](../examples/tasks/interface.vard-ui.ts), and this way of working:

1. Run `vard-ui types vard.json --client <client> --out service.ts`, and read `service.ts`. Use only the names in it: for each view its `params`, its `fields`, what it can be sorted by, and its `relations` to many rows with the fields of their rows, and for each command its `input` and `output`. It has names and no types: read `vard.json` for the type of a param or an input, and for which of them are needed.
2. Write `interface.vard-ui.ts` with one `screen(...)` at a time.
3. Run `vard-ui build interface.vard-ui.ts --service vard.json --json`. Without `--out` it checks the interface and writes nothing, so it can be run as often as needed. For each error, read the `code`, the `path` and the `message`. The message lists the names that exist, and names a key as it is written here. The path leads into the document: `/screens/project/components/task_list_list/filters/0` is the first filter of the list of `task.list` on the screen `project`. `vard-ui build` does not check the types of the TypeScript file, so a name the editor would have marked is found here instead. Add `--out vard-ui.json` to write the document when it is valid.
4. Repeat until the result is valid and has no warnings. A warning that only a change to the service can remove, such as `NO_OPTIONS` when no view lists the rows to choose among, is left, and told to a person.
5. Never edit `vard-ui.json` or `service.ts` by hand, and never change the service to make a screen build without asking a person.
6. When the work is done, report what the language or the format did not do for you, as described below.

### What the editor checks, and what only the build checks

The types are a help, and the validator decides. Run both when you can: `tsc` for the types, and `vard-ui build` for everything.

| | The editor and `tsc` | `vard-ui build` |
|---|---|---|
| The name of a view, a command and the client | yes | yes |
| A column, a field of a detail, a param of a view, an input, a field of `sort`, a relation and a column of `rows`, a value of an enum in `enums` | yes | yes |
| A key that does not exist, such as `colums` | yes | yes |
| The name in `field(...)`, `param(...)` and `output(...)`, and whether it can stand there | no | yes |
| The type of a value, such as `fixed("7")` for an `int` | no | yes |
| The name of a screen in `open`, `link`, `after`, `navigation` and `start`, and the params it is given | no | yes |
| The type of a param of a screen, such as `params: { n: "number" }` | no | yes |
| An input or a param that is needed and missing | no | yes |
| A text that lacks a language, and everything else in the table of mistakes | no | yes |

So when a field is removed from a view, the editor marks the column `"summary"`, and not `initial: field("summary")` two lines below. The build marks both.

One message of the types says less than the build. `rows` on a view without an include of a relation to many rows gives `Type '{ relation: string; ... }' is not assignable to type 'never'`. It means that the view has no such relation: `relations` of the view is `{}` in `service.ts`. The build says it in words, with the relations the view has.

The build does not mark what the types refuse when the document is the same. An object written by hand, such as `{ type: "text", text: "Hello" }` for `text("Hello")` or `{ value: "done" }` for `fixed("done")`, gives the same document as the function, and is checked in the same way. Use the functions all the same: they are what this guide describes.

### Reporting what was in the way

An AI that writes with this language **must** open an issue when it meets one of these, and not work around it in silence:

- a mistake in the language, the command or the validator,
- a message that did not say what was wrong, or suggested something that does not exist,
- something a screen needed and the language could not say,
- a place where this guide was wrong, or not enough.

The issue goes to [vard-ui-spec](https://github.com/davidtoska/vard-ui-spec/issues) when it is about the language or the command, and to [vard-ui-format](https://github.com/davidtoska/vard-ui-format/issues) when it is about what a document can hold or what a renderer does. Write it like this:

- **One issue for each round of work**, with a heading for each finding. Look through the open issues first, and add a comment to one that already says it.
- **Say the version**, and how large the work was: the number of screens, views and commands.
- **Copy the message** as it was printed, and the smallest piece of code that gives it.
- **Say what you needed to hear**, or what you wanted to write. Do not decide the solution.
- **Nothing from the application that is not needed**: no names of people, no addresses, no keys and no data.

An AI that cannot open an issue gives the same text to a person. Nothing is changed in the language because of one issue: they are gathered, and solved together.

A document that builds cannot show more than the service allows the caller to see. What an AI can get wrong is what a person sees first: the order, the labels and where a row leads. That is what a person should review.

## From code

The command is all most people need. The same is there as functions:

| Function | Does |
|---|---|
| `compile(interface)` | Turns what `ui.define` gave into the vard-ui/1 document. It does not check it: give the document and the service to `validate` of vard-ui-format |
| `serviceTypes(service, { client })` | The text of `service.ts`, from a valid vard/1 document. Without `client`, it has the views and commands of every client |
| `interfaceFor(service)` | Without `<Service>`, every name is accepted, and only the validator finds a wrong one |
