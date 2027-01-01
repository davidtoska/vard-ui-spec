// The service that the example interface is written for. `pnpm example` builds vard.json from it.
import {
  allow,
  choiceSet,
  command,
  defineService,
  e,
  entity,
  enumType,
  f,
  view,
  write,
} from "vard-spec";

const Status = enumType("TaskStatus", ["todo", "in_progress", "done"]);
const label = choiceSet("label", { managed_by_roles: ["admin"] });

const Project = entity("Project", {
  fields: { name: f.string().length(1, 80), private: f.bool().default(false) },
  visibility: {
    row: allow.any(allow.role("admin"), allow.owner(), allow.where(e.eq("row.private", false))),
    open: ["name", "private"],
  },
});

const Task = entity("Task", {
  fields: {
    project_id: f.ref(Project).onDelete("cascade"),
    assignee_id: f.ref("User").nullable().onDelete("set_null"),
    label_id: f.choice(label).nullable(),
    title: f.string().length(1, 200),
    status: f.enum(Status).default("todo"),
    due_on: f.date().nullable(),
    cost: f.decimal(2).nullable().min("0"),
    attachment: f
      .file({ accept: ["application/pdf", "image/png"], max_bytes: 5_000_000 })
      .nullable(),
  },
  visibility: {
    row: allow.authenticated(),
    open: [
      "version",
      "project_id",
      "assignee_id",
      "label_id",
      "title",
      "status",
      "due_on",
      "cost",
      "attachment",
    ],
  },
});

const User = entity("User", {
  fields: { name: f.string().length(1, 80), email: f.email() },
  visibility: { row: allow.authenticated(), open: ["name"] },
});

const taskFields = ["id", "version", "title", "status", "due_on", "cost", "assignee_id"] as const;

export default defineService({
  service: { id: "tasks", name: "Tasks", version: "1.0.0" },
  clients: {
    web: { label: "Web", auth: "session", actor_kind: "user", default_exposed: true },
    assistant: { label: "AI assistant", auth: "api_key", actor_kind: "agent" },
  },
  roles: ["member", "admin"],
  types: [Status],
  choice_sets: [label],
  entities: [User, Project, Task],
  views: [
    view("project.list", { from: Project, fields: ["id", "name", "private"], sort_by: ["name"] }),
    view("user.list", { from: User, fields: ["id", "name"], sort_by: ["name"] }),
    view("task.list", {
      from: Task,
      params: { project_id: f.uuid(), status: f.enum(Status).optional() },
      where: [
        e.eq("row.project_id", "param.project_id"),
        e.given("param.status", e.eq("row.status", "param.status")),
      ],
      fields: [...taskFields],
      include: { assignee: { fields: ["name"] }, label: { fields: ["label", "color"] } },
      sort_by: ["due_on", "title"],
      count: true,
    }),
    view("task.get", {
      from: Task,
      params: { task_id: f.uuid() },
      where: e.eq("row.id", "param.task_id"),
      fields: [...taskFields, "project_id", "label_id", "attachment"],
      include: { assignee: { fields: ["name"] }, project: { fields: ["name"] } },
    }),
    view("task.export", {
      from: Task,
      clients: ["assistant"],
      fields: ["id", "title"],
    }),
  ],
  commands: [
    command("task.create", {
      access: allow.authenticated(),
      input: {
        project_id: Task.fields.project_id,
        title: Task.fields.title,
        due_on: Task.fields.due_on.optional(),
        assignee_id: f.uuid().nullable().optional(),
        label_id: f.choice(label).nullable().optional(),
      },
      output: { task_id: f.uuid() },
      target: { entity: Project, by: "project_id" },
      writes: [write.create(Task, "project_id", "title", "due_on", "assignee_id", "label_id")],
    }),
    command("task.update", {
      access: allow.authenticated(),
      input: {
        task_id: f.ref(Task),
        title: Task.fields.title,
        due_on: Task.fields.due_on,
        assignee_id: f.uuid().nullable(),
      },
      target: { entity: Task, by: "task_id", check_version: true },
      writes: [write.update(Task, "title", "due_on", "assignee_id")],
    }),
    command("task.setStatus", {
      access: allow.authenticated(),
      input: { task_id: f.ref(Task), status: f.enum(Status) },
      target: { entity: Task, by: "task_id", check_version: true },
      writes: [write.update(Task, "status")],
    }),
    command("task.attach", {
      access: allow.authenticated(),
      input: { task_id: f.ref(Task), attachment: Task.fields.attachment },
      target: { entity: Task, by: "task_id" },
      writes: [write.update(Task, "attachment")],
    }),
    command("task.delete", {
      access: allow.role("admin"),
      input: { task_id: f.ref(Task) },
      target: { entity: Task, by: "task_id" },
      writes: [write.delete(Task)],
    }),
    command("task.purge", {
      access: allow.role("admin"),
      clients: ["assistant"],
      input: {},
      writes: [write.delete(Task)],
    }),
  ],
});
