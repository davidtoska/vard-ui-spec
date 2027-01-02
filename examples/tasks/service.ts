// Written by vard-ui types from the service "tasks" 1.0.0, for the client "web". Do not edit.
export const service = { id: "tasks", version: "1.0.0" } as const;

export type Service = {
  clients: "web";
  views: {
    "project.list": { params: never; fields: "id" | "name" | "private" | "tasks.count"; sort: "name"; relations: {} };
    "user.list": { params: never; fields: "id" | "name"; sort: "name"; relations: {} };
    "task.list": { params: "project_id" | "status"; fields: "id" | "version" | "title" | "status" | "due_on" | "cost" | "assignee_id" | "assignee.name" | "label.label" | "label.color"; sort: "due_on" | "title"; relations: {} };
    "task.get": { params: "task_id"; fields: "id" | "version" | "title" | "status" | "due_on" | "cost" | "assignee_id" | "project_id" | "label_id" | "attachment" | "assignee.name" | "project.name"; sort: never; relations: {} };
    "task.due": { params: "assignee_id" | "due_by"; fields: "id" | "version" | "title" | "status" | "due_on" | "project.name"; sort: "due_on"; relations: {} };
    "task.summary": { params: never; fields: "status" | "tasks" | "total_cost"; sort: "status"; relations: {} };
  };
  commands: {
    "task.create": { input: "project_id" | "title" | "due_on" | "assignee_id" | "label_id"; output: "task_id"; errors: never };
    "task.update": { input: "task_id" | "title" | "due_on" | "assignee_id" | "expected_version"; output: never; errors: "TaskDone" };
    "task.setStatus": { input: "task_id" | "status" | "expected_version"; output: never; errors: "SameStatus" };
    "task.attach": { input: "task_id" | "attachment"; output: never; errors: never };
    "task.delete": { input: "task_id"; output: never; errors: never };
  };
  enums: {
    "TaskStatus": "todo" | "in_progress" | "done";
  };
  choice_sets: "label";
};
