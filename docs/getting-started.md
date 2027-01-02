# Getting started

You need Node.js 22.18 or later, and the vard/1 document of your service: `vard.json`. If you write the service with vard-spec, `vard build` makes it.

## 1. Install

```sh
npm install --save-dev --save-exact github:davidtoska/vard-ui-spec#v0.2.0
```

The package is not on npm yet, so it is fetched from GitHub and built on your machine. With pnpm you must first allow it to run its build. pnpm prints the line to add.

## 2. Write the names of the service

```sh
npx --no-install vard-ui types vard.json --client web --out service.ts
```

`service.ts` has the name of every view and command the client `web` may use, with their fields, params, inputs and errors, the rows of the relations that a view brings along, and the choice sets. Without `--client` it has those of every client. Run it again when the service changes, and when you install a new version of this package. Do not edit the file.

## 3. Write the interface

`interface.vard-ui.ts`:

```ts
import { field, interfaceFor, param, screen } from "vard-ui-spec";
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
      show: ui.list("task.list", {
        params: { project_id: param("project_id") },
        columns: ["title", "status"],
      }),
    }),
  ],
});
```

The first screen lists the projects. A row leads to the second screen, which gets the `id` of the row as its param `project_id`, and gives it to the view `task.list`.

## 4. Build

```sh
npx --no-install vard-ui build interface.vard-ui.ts --service vard.json --out vard-ui.json
```

`vard-ui.json` is the vard-ui/1 document. Commit it with the TypeScript file, and run `vard-ui build ... --check` in CI, so that the two never differ. `vard-ui types ... --check` does the same for `service.ts`.

Without `--out`, `vard-ui build` checks the interface and writes nothing. `vard-ui build` runs the file, and does not check its types. A wrong name that the editor marks is also found by the build, which checks every name against the service.

## 5. Make a mistake

Take `params` out of the second list, and build again:

```
MISSING_PARAM /screens/project/components/task_list_list
  The view needs the param "project_id". Give it a value in params, or make it a filter that the user fills in.

1 error(s). Nothing was written.
```

The code is from the [rules of vard-ui/1](https://github.com/davidtoska/vard-ui-format/blob/main/spec/4-rules.md). The path says where: the screen `project`, the component `task_list_list`, which is the list of `task.list`. A longer path goes on into the component: `/filters/0` is its first filter.

The message names both ways out. The second is a [filter](guide.md#filters): the list then waits until the user has chosen a project. Put `params` back for now.

## 6. Change the service

When the service changes, run `vard-ui types` and `vard-ui build` again. If a view no longer returns a field that a screen shows, the editor marks the name, and the build fails with `UNKNOWN_FIELD`. An interface that builds fits the service it was built against.

Next: [the guide](guide.md) has the whole language.
