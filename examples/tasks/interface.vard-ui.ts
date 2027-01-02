// The web interface of the tasks service. `vard-ui build` turns it into vard-ui.json.
import {
  field,
  fixed,
  group,
  interfaceFor,
  link,
  me,
  output,
  param,
  screen,
  text,
  today,
} from "vard-ui-spec";
import { type Service, service } from "./service.ts";

const ui = interfaceFor<Service>(service);

// The same options in two forms: the users, by name.
const users = ui.options("user.list", { value: "id", label: "name" });

export default ui.define({
  interface: { id: "tasks_web", name: { en: "Tasks", nb: "Oppgaver" }, version: "1.0.0" },
  client: "web",
  languages: ["en", "nb"],
  // The menu is written for everyone. A user who cannot change the labels is not shown that entry.
  navigation: [
    { screen: "projects", label: { en: "Projects", nb: "Prosjekter" }, icon: "folder" },
    { screen: "my_tasks", label: { en: "My tasks", nb: "Mine oppgaver" }, icon: "user" },
    { screen: "summary", label: { en: "Summary", nb: "Oversikt" }, icon: "list" },
    { screen: "labels", label: { en: "Labels", nb: "Merkelapper" }, icon: "settings" },
  ],
  enums: {
    TaskStatus: {
      todo: { en: "To do", nb: "Ikke startet" },
      in_progress: { en: "In progress", nb: "Pågår" },
      done: { en: "Done", nb: "Ferdig" },
    },
  },
  errors: {
    SameStatus: {
      en: "The task already has this status.",
      nb: "Oppgaven har allerede denne statusen.",
    },
    TaskDone: {
      en: "A task that is done cannot be changed.",
      nb: "En oppgave som er ferdig, kan ikke endres.",
    },
  },
  screens: [
    screen("projects", {
      title: { en: "Projects", nb: "Prosjekter" },
      show: ui.list("project.list", {
        columns: [
          "name",
          "private",
          { field: "tasks.count", label: { en: "Tasks", nb: "Oppgaver" } },
        ],
        sort: ["name"],
        open: { screen: "project", params: { project_id: field("id") } },
        empty: { en: "No projects yet.", nb: "Ingen prosjekter ennå." },
      }),
    }),

    screen("my_tasks", {
      title: { en: "My tasks", nb: "Mine oppgaver" },
      // What is due today or is late, for the user who is signed in. Both can be changed.
      show: ui.list("task.due", {
        filters: [
          {
            param: "assignee_id",
            label: { en: "Assignee", nb: "Ansvarlig" },
            initial: me,
            options: users,
          },
          { param: "due_by", label: { en: "Due by", nb: "Frist innen" }, initial: today },
        ],
        columns: [
          "title",
          "status",
          { field: "due_on", label: { en: "Due", nb: "Frist" } },
          { field: "project.name", label: { en: "Project", nb: "Prosjekt" } },
        ],
        sort: ["due_on"],
        open: { screen: "task", params: { task_id: field("id") } },
        empty: { en: "Nothing is due.", nb: "Ingenting har frist nå." },
      }),
    }),

    screen("summary", {
      title: { en: "Summary", nb: "Oversikt" },
      show: ui.list("task.summary", {
        columns: [
          "status",
          { field: "tasks", label: { en: "Tasks", nb: "Oppgaver" } },
          { field: "total_cost", label: { en: "Total cost", nb: "Samlet kostnad" } },
        ],
        sort: ["status"],
      }),
    }),

    screen("labels", {
      title: { en: "Labels", nb: "Merkelapper" },
      show: ui.choiceSet("label"),
    }),

    screen("project", {
      title: { en: "Tasks", nb: "Oppgaver" },
      params: { project_id: "uuid" },
      show: group([
        link(
          { en: "All projects", nb: "Alle prosjekter" },
          { screen: "projects" },
          { icon: "back" },
        ),
        ui.list("task.list", {
          params: { project_id: param("project_id") },
          // The list starts with what is left to do. The user may choose another status, or none.
          filters: [{ param: "status", label: { en: "Show", nb: "Vis" }, initial: fixed("todo") }],
          columns: [
            "title",
            "status",
            { field: "due_on", label: { en: "Due", nb: "Frist" } },
            { field: "assignee.name", label: { en: "Assignee", nb: "Ansvarlig" } },
            { field: "label.label", label: { en: "Label", nb: "Merkelapp" } },
          ],
          sort: ["due_on"],
          density: "compact",
          open: { screen: "task", params: { task_id: field("id") } },
          rowActions: [
            ui.action("task.setStatus", {
              label: { en: "Done", nb: "Ferdig" },
              icon: "check",
              values: {
                task_id: field("id"),
                expected_version: field("version"),
                status: fixed("done"),
              },
            }),
          ],
          empty: { en: "No tasks here.", nb: "Ingen oppgaver her." },
        }),
        ui.form("task.create", {
          title: { en: "New task", nb: "Ny oppgave" },
          fields: [
            "title",
            { input: "due_on", label: { en: "Due", nb: "Frist" } },
            { input: "assignee_id", label: { en: "Assignee", nb: "Ansvarlig" }, options: users },
            { input: "label_id", label: { en: "Label", nb: "Merkelapp" } },
          ],
          values: { project_id: param("project_id") },
          submit: { en: "Add", nb: "Legg til" },
          emphasis: "primary",
          after: { screen: "task", params: { task_id: output("task_id") } },
        }),
      ]),
    }),

    screen("task", {
      title: { en: "Task", nb: "Oppgave" },
      params: { task_id: "uuid" },
      show: group(
        [
          group(
            [
              ui.detail("task.get", {
                params: { task_id: param("task_id") },
                fields: [
                  "title",
                  "status",
                  { field: "due_on", label: { en: "Due", nb: "Frist" } },
                  { field: "assignee.name", label: { en: "Assignee", nb: "Ansvarlig" } },
                  { field: "project.name", label: { en: "Project", nb: "Prosjekt" } },
                  "attachment",
                ],
                actions: [
                  ui.form("task.update", {
                    title: { en: "Change", nb: "Endre" },
                    fields: [
                      { input: "title", initial: field("title") },
                      {
                        input: "due_on",
                        label: { en: "Due", nb: "Frist" },
                        initial: field("due_on"),
                      },
                      {
                        input: "assignee_id",
                        label: { en: "Assignee", nb: "Ansvarlig" },
                        initial: field("assignee_id"),
                        options: users,
                      },
                    ],
                    values: { task_id: field("id"), expected_version: field("version") },
                  }),
                  link(
                    { en: "The project", nb: "Prosjektet" },
                    { screen: "project", params: { project_id: field("project_id") } },
                  ),
                  ui.action("task.delete", {
                    label: { en: "Delete", nb: "Slett" },
                    icon: "delete",
                    values: { task_id: param("task_id") },
                    confirm: { en: "Delete this task?", nb: "Slette denne oppgaven?" },
                    emphasis: "danger",
                    after: "back",
                  }),
                ],
                missing: { en: "This task is gone.", nb: "Oppgaven finnes ikke lenger." },
              }),
            ],
            { title: { en: "About", nb: "Om" } },
          ),
          group(
            [
              text(
                { en: "A PDF or a PNG of at most 5 MB.", nb: "En PDF eller PNG på høyst 5 MB." },
                { tone: "muted" },
              ),
              ui.form("task.attach", {
                fields: ["attachment"],
                values: { task_id: param("task_id") },
                confirm: {
                  en: "Save the file? It takes the place of the one that is there.",
                  nb: "Lagre filen? Den erstatter den som ligger der.",
                },
              }),
            ],
            { title: { en: "File", nb: "Fil" } },
          ),
        ],
        { layout: "tabs" },
      ),
    }),
  ],
});
