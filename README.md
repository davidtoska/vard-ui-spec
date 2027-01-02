# vard-ui-spec

**Write the user interface of a [vard/1](https://github.com/davidtoska/vard-format) service in TypeScript.**

You write screens as trees of a few components. `vard-ui build` turns them into a [vard-ui/1](https://github.com/davidtoska/vard-ui-format) document, and checks every name against the service. The document has no code, no CSS and no rules about access, so a mistake in it can never open what the service keeps closed.

> **The goal is to freeze this language.** At 1.0.0 the language, the `vard-ui` command and everything in [`api.txt`](api.txt) are locked. See [stability](docs/stability.md).
>
> Status: 0.2.0, a draft. It always has the same version as vard-ui-format, and both are frozen together. See the [changelog](CHANGELOG.md).

```ts
import { field, group, interfaceFor, param, screen } from "vard-ui-spec";
import { type Service, service } from "./service.ts";

const ui = interfaceFor<Service>(service);

export default ui.define({
  interface: { id: "tasks_web", name: "Tasks", version: "1.0.0" },
  client: "web",
  screens: [
    screen("projects", {
      title: "Projects",
      show: ui.list("project.list", {
        columns: ["name"],
        open: { screen: "project", params: { project_id: field("id") } },
      }),
    }),
    screen("project", {
      title: "Tasks",
      params: { project_id: "uuid" },
      show: group([
        ui.list("task.list", {
          params: { project_id: param("project_id") },
          filters: ["status"],
          columns: ["title", "status", { field: "assignee.name", label: "Assignee" }],
        }),
        ui.form("task.create", {
          fields: ["title", "due_on"],
          values: { project_id: param("project_id") },
        }),
      ]),
    }),
  ],
});
```

`service.ts` is written by `vard-ui types` from the vard/1 document. With it, the editor suggests `"task.list"`, its fields and its params, and marks a name that does not exist. A filter can also have a label, a help text, a value to start with and rows to choose from, and a detail can show the rows its view brings along, such as the lines of an order. See [the guide](docs/guide.md). The form does not say that `title` is a text of at most 200 characters: the command says that.

## Made to be written by people and by AI

- **Few words.** Five components that use the service (`list`, `detail`, `form`, `action`, `choiceSet`), three that do not (`group`, `text`, `link`), and five places a value can come from: `param`, `field`, `output`, `fixed`, and what the request knows, which is `me` and `today`. A filter of a list is written as a field of a form is, so what you know about one is true of the other.
- **One interface for every role.** Write every button. The screens follow what the service says this user can use, and the document has no word about it.
- **Nothing is written twice.** Types, limits and access are in the service. A label that is left out is made from the name.
- **Every mistake has an answer.** A wrong name is marked in the editor, and `vard-ui build` says what could have been written instead: `The view does not return "titel". It has: id, title, status. Did you mean "title"?`
- **A wrong document cannot do harm.** It is rejected before anything is shown, and a valid one can only ask the service for what the caller may have.

## Read

| | |
|---|---|
| [Getting started](docs/getting-started.md) | From a vard/1 document to a checked interface |
| [The guide](docs/guide.md) | The whole language, the mistakes that are easy to make, and how to let an AI write |
| [Stability](docs/stability.md) | What you can rely on |
| [Decisions](docs/decisions.md) | Why it is like this |
| [Roadmap](docs/roadmap.md) | What may come, and where it is tried first |
| [The example](examples/tasks/interface.vard-ui.ts) | Six screens of a small service, with most of the language in them |

## The command

```sh
vard-ui types vard.json --client web --out service.ts
vard-ui build interface.vard-ui.ts --service vard.json --out vard-ui.json
vard-ui check vard-ui.json --service vard.json
```

| Option | For | Does |
|---|---|---|
| `--service <file>` | `build`, `check` | The vard/1 document of the service. Needed |
| `--out <file>` | `types`, `build` | The file to write. Needed by `types`. Without it, `build` checks the interface and writes nothing |
| `--client <name>` | `types` | Only the views, commands and choice sets this client may use. Without it: those of every client |
| `--check` | `types`, `build` | Writes nothing, and fails when the file of `--out` is not up to date. Needs `--out` |
| `--json` | `build`, `check` | Prints `{ valid, errors, warnings }` on stdout |
| `-h`, `--help` | | Prints all of this |

What is wrong is printed on stderr, as a code, a path into the document and a message. The codes are those of vard-ui/1, and `NOT_COMPILED` for what a document cannot hold: two screens or two components with one name, something that is not a component where one must be, and a key that a function writes itself, such as `row_actions` for `rowActions`. `vard-ui build` names a key as the language writes it, and `vard-ui check` as the document has it. A TypeScript file that cannot be loaded is told with the file and the line, and the exit code 2. `vard-ui build` does not check the types of the TypeScript file: the editor does. Exit codes are 0 for fine, 1 for not valid or not up to date, and 2 for wrong use, such as an option the command does not take.

## Work on it

```sh
pnpm check   # builds, checks the types, the public interface and the example, and runs the tests
```

New versions are made as described in [releasing](docs/releasing.md).

## License

[MIT](LICENSE)
