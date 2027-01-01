// The editor finds a wrong name before the validator does. Each line below must be a type error.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { validate as validateService } from "vard-format";
import { serviceTypes } from "../src/index.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = mkdtempSync(join(root, "test", "types-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const read = (path: string) => readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
const service = JSON.parse(read("examples/tasks/vard.json"));

const WRONG = `
import { fixed, interfaceFor, screen, text } from "vard-ui-spec";
import { type Service, service } from "../../examples/tasks/service.ts";
const ui = interfaceFor<Service>(service);
const base = { interface: { id: "t", name: "T", version: "1" }, screens: [screen("a", { title: "A", show: text("Hi") })] };

// @ts-expect-error: a view the service does not have
ui.list("task.all", { columns: [] });
// @ts-expect-error: a view for another client
ui.list("task.export", { columns: [] });
// @ts-expect-error: a column the view does not return
ui.list("project.list", { columns: ["title"] });
// @ts-expect-error: a field of a related row that the view does not bring along
ui.list("task.list", { columns: [{ field: "assignee.email" }] });
// @ts-expect-error: a param the view does not have
ui.list("task.list", { columns: ["title"], params: { owner_id: fixed("x") } });
// @ts-expect-error: a filter on a param the view does not have
ui.list("task.list", { columns: ["title"], filters: ["title"] });
// @ts-expect-error: an order the view does not offer
ui.list("task.list", { columns: ["title"], sort: ["status"] });
// @ts-expect-error: a field the detail does not have
ui.detail("task.get", { fields: ["label.label"] });
// @ts-expect-error: a command the service does not have
ui.form("task.finish", { fields: [] });
// @ts-expect-error: a command for another client
ui.action("task.purge", { label: "Purge" });
// @ts-expect-error: an input the command does not have
ui.form("task.create", { fields: ["name"] });
// @ts-expect-error: a value for an input the command does not have
ui.action("task.delete", { label: "Delete", values: { id: fixed("x") } });
// @ts-expect-error: an icon that is not in the list
ui.action("task.delete", { label: "Delete", icon: "rocket" });
// @ts-expect-error: options from a field the view does not return
ui.options("user.list", { value: "id", label: "email" });
// @ts-expect-error: a client the service does not have
ui.define({ ...base, client: "mobile" });
// @ts-expect-error: an enum the service does not have
ui.define({ ...base, client: "web", enums: { Priority: { high: "High" } } });
// @ts-expect-error: a value the enum does not have
ui.define({ ...base, client: "web", enums: { TaskStatus: { cancelled: "Cancelled" } } });
// @ts-expect-error: a list without columns
ui.list("project.list", {});
// @ts-expect-error: an action without a label
ui.action("task.delete", {});
`;

test("the editor marks a name that the service does not have", () => {
  writeFileSync(join(dir, "wrong.ts"), WRONG);
  writeFileSync(join(dir, "tsconfig.json"), '{"extends":"../../tsconfig.json","include":["."]}');
  // tsc fails on an expected error that did not come, and on any other error.
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", dir], {
    stdio: ["ignore", "inherit", "inherit"],
  });
});

test("the names of a service are written for one client, or for all", () => {
  assert.equal(validateService(service).valid, true);
  assert.equal(serviceTypes(service, { client: "web" }), read("examples/tasks/service.ts"));
  const web = serviceTypes(service, { client: "web" });
  const all = serviceTypes(service);
  assert.ok(!web.includes('"task.export"') && !web.includes('"task.purge"'));
  assert.ok(all.includes('"task.export": { params: never; fields: "id" | "title"; sort: never }'));
  assert.ok(all.includes('clients: "web" | "assistant";'));
  // The version that a command checks is an input like the others.
  assert.ok(
    web.includes(
      '"task.setStatus": { input: "task_id" | "status" | "expected_version"; output: never }',
    ),
  );
  const empty = structuredClone(service);
  delete empty.types;
  assert.ok(serviceTypes(empty, { client: "assistant" }).includes("  enums: {};"));
});
