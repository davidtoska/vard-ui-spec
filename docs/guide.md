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
- `sort` can only name fields in the `sort_by` of the view.
- `layout` is `"table"` (default) or `"cards"`, and `density` is `"normal"` (default) or `"compact"`.
- `open` is where a row leads, and `rowActions` are forms, actions and links shown with each row. Both can read the row with `field(...)`. In the document, and in the path of an error, `rowActions` is `row_actions`.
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

- How a filter is filled in follows the type of the param, as a form field follows its input: an enum is one of its values, a `date` is a date field, and a `bool` is a switch.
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
- A file input is a field. The user uploads the file.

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
| A text in only one of the languages | The warning `MISSING_TRANSLATION`, or `MISSING_TEXT` when it is the first language | Write it in every language of `languages` |
| A key that does not exist | `SCHEMA` or `UNKNOWN_KEY`. Errors of the structure come alone, before every other | Fix them first, and build again |

## Writing with an AI

The language is made so that an AI can write an interface, and so that a wrong one is found before it is shown. Give the AI this page, `service.ts` and the [example](../examples/tasks/interface.vard-ui.ts), and this way of working:

1. Run `vard-ui types vard.json --client <client> --out service.ts`, and read `service.ts`. Use only the names in it: for each view its `params`, its `fields`, what it can be sorted by, and its `relations` to many rows with the fields of their rows, and for each command its `input` and `output`. It has names and no types: read `vard.json` for the type of a param or an input, and for which of them are needed.
2. Write `interface.vard-ui.ts` with one `screen(...)` at a time.
3. Run `vard-ui build ... --json`. For each error, read the `code`, the `path` and the `message`. The message lists the names that exist. The path leads into the document: `/screens/project/components/task_list_list/filters/0` is the first filter of the list of `task.list` on the screen `project`. `vard-ui build` does not check the types of the TypeScript file, so a name the editor would have marked is found here instead.
4. Repeat until the result is valid and has no warnings. A warning that only a change to the service can remove, such as `NO_OPTIONS` when no view lists the rows to choose among, is left, and told to a person.
5. Never edit `vard-ui.json` or `service.ts` by hand, and never change the service to make a screen build without asking a person.
6. When the work is done, report what the language or the format did not do for you, as described below.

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
