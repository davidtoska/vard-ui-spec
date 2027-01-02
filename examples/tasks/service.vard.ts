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
  hasMany,
  view,
  write,
} from "vard-spec";

const Status = enumType("TaskStatus", ["todo", "in_progress", "done"]);
// The labels that the service starts with. Those with the role admin can change them in the screen.
const label = choiceSet("label", {
  managed_by_roles: ["admin"],
  options: [
    { key: "bug", label: "Bug", color: "#b3261e" },
    { key: "idea", label: "Idea", color: "#0a66c2" },
  ],
});

const Project = entity("Project", {
  fields: { name: f.string().length(1, 80), private: f.bool().default(false) },
  relations: { tasks: hasMany("Task", "project_id") },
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
  service: { id: "tasks", name: "Tasks", version: "1.0.0", time_zone: "Europe/Oslo" },
  clients: {
    web: { label: "Web", auth: "session", actor_kind: "user", default_exposed: true },
    assistant: { label: "AI assistant", auth: "api_key", actor_kind: "agent" },
  },
  roles: ["member", "admin"],
  types: [Status],
  choice_sets: [label],
  entities: [User, Project, Task],
  views: [
    view("project.list", {
      from: Project,
      fields: ["id", "name", "private"],
      // One number for each project: how many tasks it has.
      include: { tasks: { fields: [], totals: { count: { op: "count" } } } },
      sort_by: ["name"],
    }),
    view("user.list", { from: User, fields: ["id", "name"], sort_by: ["name"] }),
    view("task.list", {
      from: Task,
      params: { project_id: f.ref(Project), status: f.enum(Status).optional() },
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
      params: { task_id: f.ref(Task) },
      where: e.eq("row.id", "param.task_id"),
      fields: [...taskFields, "project_id", "label_id", "attachment"],
      include: { assignee: { fields: ["name"] }, project: { fields: ["name"] } },
    }),
    // What one person has left to do. due_by leaves out those that are due later, or have no date.
    view("task.due", {
      from: Task,
      params: { assignee_id: f.ref("User"), due_by: f.date().optional() },
      where: [
        e.eq("row.assignee_id", "param.assignee_id"),
        e.neq("row.status", "done"),
        e.given("param.due_by", e.lte("row.due_on", "param.due_by")),
      ],
      fields: ["id", "version", "title", "status", "due_on"],
      include: { project: { fields: ["name"] } },
      sort_by: ["due_on"],
    }),
    // A report: one row for each status.
    view("task.summary", {
      from: Task,
      fields: ["status"],
      totals: { tasks: { op: "count" }, total_cost: { op: "sum", field: "cost" } },
      sort_by: ["status"],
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
        assignee_id: f.ref("User").nullable().optional(),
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
        assignee_id: f.ref("User").nullable(),
      },
      target: { entity: Task, by: "task_id", check_version: true },
      errors: { TaskDone: { status: 409, when: e.eq("target.status", "done") } },
      writes: [write.update(Task, "title", "due_on", "assignee_id")],
    }),
    command("task.setStatus", {
      access: allow.authenticated(),
      input: { task_id: f.ref(Task), status: f.enum(Status) },
      target: { entity: Task, by: "task_id", check_version: true },
      // The button "Done" is then only shown for a task that is not done.
      errors: { SameStatus: { status: 409, when: e.eq("target.status", "input.status") } },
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
