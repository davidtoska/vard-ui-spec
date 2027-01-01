// Written by vard-ui types from the service "tasks" 1.0.0, for the client "web". Do not edit.
export const service = { id: "tasks", version: "1.0.0" } as const;

export type Service = {
  clients: "web";
  views: {
    "project.list": { params: never; fields: "id" | "name" | "private"; sort: "name"; relations: {} };
    "user.list": { params: never; fields: "id" | "name"; sort: "name"; relations: {} };
    "task.list": { params: "project_id" | "status"; fields: "id" | "version" | "title" | "status" | "due_on" | "cost" | "assignee_id" | "assignee.name" | "label.label" | "label.color"; sort: "due_on" | "title"; relations: {} };
    "task.get": { params: "task_id"; fields: "id" | "version" | "title" | "status" | "due_on" | "cost" | "assignee_id" | "project_id" | "label_id" | "attachment" | "assignee.name" | "project.name"; sort: never; relations: {} };
  };
  commands: {
    "task.create": { input: "project_id" | "title" | "due_on" | "assignee_id" | "label_id"; output: "task_id" };
    "task.update": { input: "task_id" | "title" | "due_on" | "assignee_id" | "expected_version"; output: never };
    "task.setStatus": { input: "task_id" | "status" | "expected_version"; output: never };
    "task.attach": { input: "task_id" | "attachment"; output: never };
    "task.delete": { input: "task_id"; output: never };
  };
  enums: {
    "TaskStatus": "todo" | "in_progress" | "done";
  };
};
