# The guide

Everything in the language, in the order you need it. The examples use the service in [`examples/tasks`](../examples/tasks/service.vard.ts), and `ui` is `interfaceFor<Service>(service)`. One example, for [`rows`](#rows), needs a service of another kind, and says so.

## The interface

```ts
ui.define({
  interface: { id: "tasks_web", name: { en: "Tasks", nb: "Oppgaver" }, version: "1.0.0" },
  client: "web",
  languages: ["en", "nb"],
  start: "projects",
  navigation: [{ screen: "projects", label: { en: "Projects", nb: "Prosjekter" }, icon: "folder" }],
  enums: { TaskStatus: { todo: { en: "To do", nb: "Ikke startet" }, done: "Done" } },
  errors: { TaskDone: { en: "A task that is done cannot be changed.", nb: "En ferdig oppgave kan ikke endres." } },
  screens: [screen("projects", { title: "Projects", show: text("Nothing yet.") })],
});
```

| Key | Meaning |
|---|---|
| `interface` | The `id`, `name` and `version` of the interface itself. `name` is a text, as a title is |
| `client` | The client of the service that this interface is. One interface is one client |
| `languages` | The languages of the texts. Default `["en"]` |
| `start` | The first screen. Default: the first in `screens` |
| `navigation` | The menu. Only screens without params can be in it |
| `enums` | Labels for the values of enums. A value without one is shown as it is written |
| `errors` | What the user reads when a command stops, for each [code the commands declare](#texts-for-errors) |
| `screens` | The screens |

Export it as the default of the file. `compile(...)` turns it into the document, and `vard-ui build` does that for you.

## Texts

A text is a string, or one string for each language. A string alone is used in every language.

```ts
text("Nothing yet.");
text({ en: "Nothing yet.", nb: "Ingenting ennå." });
```

Every text must be there in the first language of `languages`. An object without it is the error `MISSING_TEXT`, and nothing is built. An object that lacks one of the other languages is the warning `MISSING_TRANSLATION`, and the first language is shown instead.

The renderer shows the language the user chose. Otherwise it is the one in `languages` that fits the user best, and the first when none does. How the user chooses is up to the renderer, and a document cannot say it.

A label you leave out is made from the name: the column `due_on` gets `Due on`, and `assignee.name` gets `Assignee name`. Write a label when that is not good enough.

### Texts for errors

A command of the service can declare errors of its own, such as `TaskDone`. `errors` says what the user reads when a command stops with one of them:

```ts
ui.define({
  interface: { id: "tasks_web", name: "Tasks", version: "1.0.0" },
  client: "web",
  errors: { TaskDone: "A task that is done cannot be changed.", SameStatus: "The task already has this status." },
  screens: [screen("projects", { title: "Projects", show: text("Nothing yet.") })],
});
```

The codes of each command are its `errors` in `service.ts`. Say what the user can do about it, and not the code. Without a text, the user reads the general one of the service, which is in one language. Errors of the standard, such as a text that is too long, an e-mail address that is in use or a row that someone else has changed, have words in the renderer: writing `VersionConflict` here is the error `UNKNOWN_ERROR`.

## What the user can use

**Write every button and every screen, in one interface. The user sees those they can use.** The renderer asks the service what this caller can use, and the screens follow the answer. There is nothing to write about it:

- A list or a detail of a view that is closed to the user is not shown, and neither is a form or an action of a command that is.
- A button with `values` is shown when the service says yes to those values. "Delete" is then only on the rows this user may delete, and "Done" only on those that are not done, when the command has a `when` that says so.
- A tab, a group, a screen and an entry in the menu that have nothing left the user can use are not shown. When the first screen is closed, the first one in the menu that is open takes its place.
- A field the user may not read is left out of the detail, and a column is left out when every row lacks it.

So two roles do not need two interfaces, and a button that shows for the wrong user is a rule to change in the service: `access`, `visibility`, or a `when` on an error of the command. The service still checks every command in full, whatever was shown.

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
| `me` | Who is signed in: the id of the `User`, a `uuid` | Everywhere, also in a filter |
| `today` | The day, a `date`, in the `time_zone` of the service | Everywhere, also in a filter |
| `fixed("done")` | A fixed value | Everywhere |

A value must have the type of what it is given to. `field("title")` cannot be given to a `uuid`.

The editor does not check a value. `field("titel")`, `param("nothing")`, `output("id")` and `fixed("7")` for an `int` are all accepted by the types, since a value does not know where it is used. `vard-ui build` checks each of them: the name, the type, and whether the value can stand where it is. See [What the editor checks, and what only the build checks](#what-the-editor-checks-and-what-only-the-build-checks).

`me` and `today` are values, and not functions: write `me`, without parentheses.

```ts
ui.list("task.due", {
  filters: [
    { param: "assignee_id", initial: me, options: ui.options("user.list", { value: "id", label: "name" }) },
    { param: "due_by", initial: today },
  ],
  columns: ["title", "due_on"],
});
```

- They check nothing. A button "Take it" can send `assignee_id: me`, and the service decides whether that is allowed. What a user may only see of their own is a rule in the service, and not a param with `me`.
- `today` needs `time_zone` in the service, or the build stops with `UNKNOWN_VARIABLE`. It is the day of the service, and not of the user's machine.
- There is no value for now, and none for tomorrow. Give the param or the input a `default` in the service, such as `f.date().default(e.today(14))`, and the filter or the field starts with it. That is also the best place for today, when every screen should start with it.
- There is no value for the role of the user: see [what the user can use](#what-the-user-can-use).
- To show the name of the user, use a detail of a view that takes the id of a user, with `me` as its param.

A value can turn out to be `null` when the screen runs, such as `field("assignee_id")` of a task without an assignee, or `me` for a caller who is not signed in:

- A way to another screen with a `null` for one of its params is not offered: a link with it is not shown.
- An action or a form with a `null` in `values`, for an input that does not take `null`, is shown and cannot be used.
- A view with a `null` in `params`, for a param that does not take `null`, is not asked. The list then shows `empty`, and never the rows of everyone.
- An `initial` that is `null` gives an empty field, or an empty filter.

A field that the user may not read is not `null`: it is left out of the row. A form field that starts with it is empty and is not sent until the user fills it in, so that a stored value is not replaced unseen. In `values` and in a way it works as the `null` above.

A way to another screen is the name of the screen, and a value for each of its params:

```ts
link("The project", { screen: "project", params: { project_id: param("project_id") } });
```

## list

The rows of a view.

```ts
ui.list("task.list", {
  title: "Tasks",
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

- `title` is a [heading](#headings) above the list and its filters. It is there also when the list has no rows.
- `params` gives values to params of the view. Every param the view needs must have one, or be a [filter](#filters).
- `filters` are the params the user may set. A param is in `params` or in `filters`, never in both.
- `columns` are fields the view returns. `assignee.name` is a field of a row the view brings along. Rows of a relation to many, such as the lines of an order, are not fields of the row: a detail shows them with [`rows`](#rows).
- Columns that several lists share can be written once, with `as const`: `const taskColumns = ["title", "status"] as const`, and then `columns: taskColumns`. The same goes for every other list in the language.
- `sort` is the order the list asks the view for. It is fixed: it is not a list of columns the user can sort by. It can only name fields in the `sort_by` of the view. A renderer may let the user sort by the other fields in `sort_by`, and a document cannot ask for that or stop it.
- `layout` is `"table"` (default) or `"cards"`, and `density` is `"normal"` (default) or `"compact"`.
- `open` is where a row leads, and `rowActions` are forms, actions and links shown with each row. Both can read the row with `field(...)`. In the document, and in the path of an error, `rowActions` is `row_actions`. Write `rowActions`: the build refuses `row_actions` in the TypeScript file.
- How a field is shown follows its type in the service: a `bool` as yes or no, an enum as the label of its value, a list as its values after each other, and `null` as nothing. A `file` field is shown as the name of the file, with a way to download it when the row has its `id`. So a view that returns a file must return `id` too, or the name is only a text. The same holds in a detail, and in `rows`, where the row is the related row: its include must have `id` among its fields.
- The list offers the next page by itself, as long as the view has more rows.
- A view with [totals](#reports-and-totals) is shown as any other: a total is a column.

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
| `help` | A text that explains the filter, as on a form field |
| `initial` | The value the filter starts with: `param(...)` of the screen, `me`, `today` or `fixed(...)`. Never `field(...)` or `output(...)`: a filter is there before any row and any command |
| `options` | Lets the user choose among the rows of a view, made by `ui.options` as for a form field. `value` must have the type of the param |

- How a filter is filled in follows the type of the param, as a form field follows its input: an enum is one of its values, a `date` is a date field, a number is a number field, and a `decimal` is sent as text. A param that is a list is filled in as values that can be added and removed.
- A `bool` is a switch, or one of three choices when it may be `null`. A `bool` that may be left out is not sent until the user sets it, so a filter for such a param has three states: not set, yes and no. It is not a plain switch with two. How the three are drawn is up to the renderer.
- A filter the user left empty is not sent, unless its param has a `default` in the service. A filter with `initial` is sent from the first request.
- A filter for a param with a `default` in the service starts with that default, when it has no `initial`. It cannot be emptied, with or without `initial`, unless the param may be `null`. An empty one is then sent as `null`, and never left out, since the service would filter by the default. When the param may not be `null`, and an `initial` that is `null` leaves the filter empty, the view is not asked until the user fills it in.
- The filters are as the user left them when the user comes back to the screen.
- A param the view needs can be a filter, with or without `initial`. With it, the list starts with that value: here with the project the screen was opened with, and the user may choose another. Without it, [the list waits](#a-list-that-waits-for-the-user).
- A `uuid` param needs `options`, or the user would have to type the id. The validator warns with `NO_OPTIONS`, and names the views that have the rows when the service says what the param refers to.
- A filter cannot depend on another filter.
- A `date` is chosen as a whole day, and there is no filter for a month. Give the view two params, from and to, and say in `help` what to choose. Or store the month as a text, such as `2027-01`.

### A list that waits for the user

A filter for a param the view needs can start empty. The list then waits for the user, and nothing is asked of the service:

```ts
ui.list("task.list", {
  title: "Tasks of a project",
  filters: [
    {
      param: "project_id",
      label: "Project",
      help: "Choose a project to see its tasks.",
      options: ui.options("project.list", { value: "id", label: "name" }),
    },
    "status",
  ],
  columns: ["title", "status"],
});
```

- Until every filter that the view needs has a value, the list shows its `title`, all its filters, and a sentence that names what to choose. The sentence is the renderer's own. There are no rows, no `empty` and no error.
- When the user empties such a filter later, the rows are taken away, and the sentence is back.
- The renderer never chooses for the user, also when there is only one choice. Give the filter `initial` when the list should start with something.
- So a search for what is free from one time to another is a view that needs both params, and a list with both as filters. The params need not be optional in the service for the sake of the screen.
- A detail has no filters, and never waits. Everything its view needs is in `params`.

## detail

The first row of a view, with a label for each field. It needs a view that a param narrows to one row, such as `task.get` with `task_id`. Without such a view, put the forms and actions in `rowActions` of a list.

```ts
ui.detail("task.get", {
  title: "The task",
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

`title` is a [heading](#headings) above the fields. `actions` are forms, actions and links shown with the row. They can read it with `field(...)`.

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
- All the rows the view returned are shown, in the order the view gave them. The view decides how many there are, and in which order. When there are as many as the `limit` of the include, the user is told that there may be more.
- The rows are only shown. There are no pages, no filters, no order to choose, no `open` and no actions on them, and `field(...)` cannot read them. A table that needs any of that is a `list` with a view of its own, on a screen the row leads to.

## Reports and totals

A view in the service can count and sum with `totals`. To an interface they are ordinary fields, so there is no new word to learn. A report is a `list`, a grand total is a `detail`, and a number for each row is a column:

```ts
ui.list("task.summary", {
  columns: ["status", { field: "tasks", label: "Tasks" }, { field: "total_cost", label: "Total cost" }],
  sort: ["status"],
});
ui.list("project.list", { columns: ["name", { field: "tasks.count", label: "Tasks" }] });
```

- `task.summary` has one row for each status, with how many tasks there are and what they cost.
- `tasks.count` is a total of an include with no fields of its own, which gives one number for each project. It is among the `fields` of the view in `service.ts`. Such an include has no rows, and cannot be in `rows`.
- An include with both fields and totals gives one row for each group. Those are shown with [`rows`](#rows), with the totals among the `columns`.
- Only what the user may see is counted. A sum is left out of the row when the user may not read all that is behind it, and is then shown as a field that was left out.
- A total beside a list does not follow the filters the user sets in that list. A report with filters is a list over a grouped view, with filters of its own.
- An interface cannot count or sum by itself. When no view has the number, add `totals` to one in the service.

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
- `label` of `ui.options` is the field that is shown, or a list of two or three: `ui.options("task.list", { value: "id", label: ["title", "due_on"], params: { project_id: param("project_id") } })`. They are shown after each other, and one that is `null` is passed over. Use it when one field does not tell the rows apart. The rows are asked for in the order of the first of them, when the view can be sorted by it.
- `options` of another kind than the input takes, such as projects for an input that refers to a user, is the warning `WRONG_OPTIONS`. It is given when the service says what the input refers to: `f.ref(User)` and not `f.uuid()`.
- `initial` is what a field starts with: `field(...)` of the row, `param(...)`, `me`, `today` or `fixed(...)`. Without it, a field starts with the `default` of its input, when the input has one, also when that is the day or the time of the request.
- An input that may be left out is left out when the field is empty. A field that started with a value from `initial`, and that the user emptied, is sent as `null` when the input may be `null`. That is how a form empties a value that is stored.
- An empty field for an input with a `default` is never left out, since the service would fill in the default. It is sent as `null` when the input may be `null`, and is otherwise an error at the field.
- A list, such as tags, is filled in as values that can be added and removed, and `field("tags")` can be its `initial`. A list that the user emptied is sent as an empty list.
- **The rows of a relation to many cannot be the `initial` of a list.** The view may not have given all of them, and a command that replaces the whole list would remove the rest. Use one command that adds and one that removes: show the rows in a `list` with a view of its own, with the one that removes in `rowActions`, and the form for the one that adds beside it. When the command must replace the whole list, its field starts empty. Let the input be optional in the service, and let the handler change nothing when it is left out: a list that must be sent is sent empty when the user did not touch it, and every row would be removed. Say in `help` that the list is replaced. The validator gives no warning for such a form.
- A text field has several lines when the `max_len` of the input is above 200. There is no key for it.
- The user is told that the command went well. There is nothing to write for it.
- `submit` is the text of the button, and `confirm` is a text the user must agree to before the command runs, as in an action. Use it for what cannot be undone.
- A form needs at least one field. A command where the user fills in nothing is an `action`.
- An input with a choice set, such as `label_id`, offers the options of the set by itself. To let the user change the options, see [choiceSet](#choiceset).
- A file input is a field. The user uploads the file. Nothing can be given to it in `values` or `initial`.
- A view that gives `options` should return few rows. The renderer must let the user reach every row, and the format does not say how: with a search, with pages, or by reading everything. There is no key for a limit, and none for a search.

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

## choiceSet

The options of a choice set of the service, which the user can add to, change, put in another order, archive and bring back. It is the whole screen for it:

```ts
screen("labels", { title: { en: "Labels", nb: "Merkelapper" }, show: ui.choiceSet("label") });
```

- The sets of the client are `choice_sets` in `service.ts`.
- There is nothing more to write than an `id`. A title comes from the screen, or from a `group` around it.
- Only those with a role in `managed_by_roles` of the set are shown it. Put the screen in the menu: it is not there for anyone else.
- An option cannot be deleted, and its key cannot be changed, since rows that are stored point at it. It is archived, and can then not be chosen any more.
- A field of a form that uses the set does not need this: it offers the options by itself, to everyone.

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

### Headings

A list, a detail, a form, an item of `rows` and a group can have a `title`, which is shown as a heading. One list needs no group around it to get a heading. Use the `title` of a group for a heading over several components.

The level of a heading is not written. The title of the screen is the first level, and a component with a title is one level below the nearest title it is inside. The title of a tab only names the tab.

`tone` of a text is `"normal"` (default), `"muted"` or `"warning"`. There are no other values. `"danger"` is a value of `emphasis`, and not of `tone`.

The icons are `add`, `archive`, `back`, `calendar`, `check`, `close`, `delete`, `download`, `edit`, `file`, `filter`, `folder`, `forward`, `home`, `info`, `link`, `list`, `lock`, `mail`, `more`, `phone`, `refresh`, `search`, `settings`, `star`, `time`, `upload`, `user`, `users` and `warning`.

## Ids

Every component gets an id in the document. It is made from what the component is: the list of `task.list` is `task_list_list`, and the form of `task.create` is `task_create_form`, and the choice set `label` is `label_choice_set`. A second one of the same kind gets `_2`. Give `id` to choose it yourself, for a component whose id should stay the same when others are added. Two components of a screen cannot be given the same `id`, and a component that is given the id another would have made for itself takes it, so that the other gets `_2`:

```ts
group([text("Hello")], { id: "page" });
```

## What cannot be written

These are not in the language, and not in the format. Do what the table says instead, and do not look for another way around them. Where it says *why*, the format has the whole reason, and more about what to do, in [What a document cannot say](https://github.com/davidtoska/vard-ui-format/blob/main/docs/left-out.md).

| Not there | Because |
|---|---|
| Who may see a screen or a button, such as `roles` or `hidden` | The service decides, and the screens [follow its answer](#what-the-user-can-use). Write them all |
| The type, the limits or the default of an input | The command has them |
| Conditions, such as a field shown only when another is set | A document has no code. A button that only makes sense in one state has a `when` in the service, and is then only shown there |
| Colours, sizes, CSS and HTML | The renderer has them. Use `emphasis`, `tone`, `layout` and `density` |
| A new kind of component | The list is closed, so that every renderer can show every document |
| A value for now, for another day than today, or for the role of the user | A `default` in the service covers the first two, and the third is for the service to use. See [values](#values) |
| A count or a sum | The view has it, as `totals` in the service. See [reports and totals](#reports-and-totals) |
| A total that follows the filters of a list beside it | Use a list over a view with totals, with the same filters. It is a report of its own ([why](https://github.com/davidtoska/vard-ui-format/blob/main/docs/left-out.md#a-total-under-a-list-that-follows-its-filters)) |
| A title with a value in it | Put a detail under the title |
| A month as a way to show or choose a date | Use two params, from and to, or store a text. See [filters](#filters) ([why](https://github.com/davidtoska/vard-ui-format/blob/main/docs/left-out.md#a-month)) |
| A time zone for the screens | A `timestamp` is shown and filled in in the time zone of the user. `time_zone` of the service only decides which day it is. For a place with a zone of its own, let the service have the time of the place as a `date` and a text ([why](https://github.com/davidtoska/vard-ui-format/blob/main/docs/left-out.md#a-time-zone-for-the-screens)) |
| Rows as columns, such as a column for each supplier or each month | The columns would come from the data. Use a flat list with a column for the supplier, sorted by it, or a view with `totals` that has one row for each ([why](https://github.com/davidtoska/vard-ui-format/blob/main/docs/left-out.md#rows-as-columns)) |
| Values of related rows in one column or one field, such as the names of all the labels of a task | Some of the rows can be missing, and nothing would say so. Show them with [`rows`](#rows) of a detail, and how many there are as a [total](#reports-and-totals) in the list. Store short texts and values of an enum as a list on the row ([why](https://github.com/davidtoska/vard-ui-format/blob/main/docs/left-out.md#values-of-related-rows-in-one-column)) |
| A form that starts with the rows of a relation to many, such as the members of a project | **Stored rows could be removed by a user who never saw them.** Use one command that adds a row and one that removes it. See [form](#form) ([why](https://github.com/davidtoska/vard-ui-format/blob/main/docs/left-out.md#a-form-for-the-rows-of-a-relation)) |
| Actions on the `rows` of a detail | Use a list with a view of its own |
| An option of a choice set, named by its key | It can be archived. Use an enum in the service when a screen depends on the value |
| Options that depend on another field, a param of a screen that is a `decimal`, the output of a command on the screen, files shown as pictures | Not yet: they may come in a later version. Say that you needed it, as described in [Reporting what was in the way](#reporting-what-was-in-the-way) |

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
| A param the view needs, in neither `params` nor `filters` | `MISSING_PARAM` | Give it a value in `params`, or make it a [filter](#filters) that the user fills in |
| `filters` on a detail | `UNKNOWN_KEY`: only a list has filters | Give the values in `params`, or use a list |
| `today` with a service that has no `time_zone` | `UNKNOWN_VARIABLE`, with what to add to the service | Add `time_zone` to the service, such as `"Europe/Oslo"`. Ask a person first |
| `me()` or `today()` | `vard-ui build` stops with `Cannot load ...: me is not a function` | `me` and `today`, without parentheses |
| `roles`, `hidden` or another key about access | `UNKNOWN_KEY`: there is nothing to write | Leave it out. The screens follow the service |
| A code in `errors` that no command of the client declares, or a code of the standard | `UNKNOWN_ERROR`, with the codes there are | Use the codes in `service.ts` |
| A choice set the service does not have, or that is for another client | `UNKNOWN_CHOICE_SET` or `NOT_FOR_CLIENT` | Use a name in `choice_sets` of `service.ts` |
| `options` with the rows of another entity than the input or the param refers to | The warning `WRONG_OPTIONS` | Choose among the rows of the entity it names |
| `expected_version` as a field of a form | The warning `VERSION_FIELD` | Give it `field("version")` in `values` |
| A file in `columns`, `fields` or `rows`, without the `id` of its row in the view | The warning `NO_DOWNLOAD` | Add `id` to the view or the include in the service |
| A param in `filters` twice, or in `filters` and in `params` | `PARAM_TWICE` | Keep one of them |
| `field(...)` as the `initial` of a filter | `ROW_NEEDED` | `param(...)`, `me`, `today` or `fixed(...)`. A filter has no row |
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

1. Run `vard-ui types vard.json --client <client> --out service.ts`, and read `service.ts`. Use only the names in it: for each view its `params`, its `fields`, what it can be sorted by, and its `relations` to many rows with the fields of their rows, and for each command its `input`, its `output` and its `errors`. Its `choice_sets` are those the client can use. It has names and no types: read `vard.json` for the type of a param or an input, and for which of them are needed.
2. Write `interface.vard-ui.ts` with one `screen(...)` at a time. Write what every role needs, in the same interface, and nothing about who may use it. Give each code in `errors` a text.
3. Run `vard-ui build interface.vard-ui.ts --service vard.json --json`. Without `--out` it checks the interface and writes nothing, so it can be run as often as needed. For each error, read the `code`, the `path` and the `message`. The message lists the names that exist, and names a key as it is written here. The path leads into the document: `/screens/project/components/task_list_list/filters/0` is the first filter of the list of `task.list` on the screen `project`. `vard-ui build` does not check the types of the TypeScript file, so a name the editor would have marked is found here instead. Add `--out vard-ui.json` to write the document when it is valid.
4. Repeat until the result is valid and has no warnings. A warning that only a change to the service can remove, such as `NO_OPTIONS` when no view lists the rows to choose among, is left, and told to a person.
5. Never edit `vard-ui.json` or `service.ts` by hand, and never change the service to make a screen build without asking a person.
6. When the work is done, report what the language or the format did not do for you, as described below.

### What the editor checks, and what only the build checks

The types are a help, and the validator decides. Run both when you can: `tsc` for the types, and `vard-ui build` for everything.

| | The editor and `tsc` | `vard-ui build` |
|---|---|---|
| The name of a view, a command and the client | yes | yes |
| A column, a field of a detail, a param of a view, an input, a field of `sort`, a relation and a column of `rows`, a value of an enum in `enums`, a choice set, each field in the `label` of `options` | yes | yes |
| A code in `errors` | yes, when the client has a command with one | yes |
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
| `serviceTypes(service, { client })` | The text of `service.ts`, from a valid vard/1 document. Without `client`, it has the views, commands and choice sets of every client |
| `interfaceFor(service)` | Without `<Service>`, every name is accepted, and only the validator finds a wrong one |
