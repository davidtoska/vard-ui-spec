// The editor finds a wrong name before the validator does. Each line below must be a type error.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { validate as validateService } from "vard-format";
import { compile as compileService } from "vard-spec";
import { serviceTypes } from "../src/index.ts";
import ordersSpec from "./fixtures/orders.vard.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = mkdtempSync(join(root, "test", "types-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const read = (path: string) => readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
const service = JSON.parse(read("examples/tasks/vard.json"));
// A service where a view brings rows of a relation to many along.
const orders = compileService(ordersSpec);

const WRONG = `
import { field, fixed, group, interfaceFor, me, param, screen, text, today } from "vard-ui-spec";
import { type Service, service } from "../../examples/tasks/service.ts";
import { type Service as Orders, service as orders } from "./orders.ts";
const ui = interfaceFor<Service>(service);
const shop = interfaceFor<Orders>(orders);
const customers = shop.options("customer.list", { value: "id", label: "name" });

// What is right is not marked.
ui.list("task.list", { columns: ["title"], filters: ["status", { param: "project_id", label: "Project", initial: param("project_id") }] });
shop.list("order.list", { columns: ["number"], filters: [{ param: "customer_id", options: customers }, { param: "since", initial: fixed("2027-01-01T00:00:00Z") }] });
shop.detail("order.get", { fields: ["number"], rows: [{ relation: "lines", title: "Lines", columns: ["quantity", { field: "product.name", label: "Product" }], empty: "None." }] });
shop.form("order.remove", { fields: [], values: { order_id: field("id") }, confirm: { en: "Remove it?" } });
shop.options("order.list", { value: "id", label: ["number", "customer.name"] });
shop.detail("product.sales", { fields: ["name"], rows: [{ relation: "lines", columns: ["quantity", "count"] }] });
ui.list("task.due", { columns: ["title"], filters: [{ param: "assignee_id", initial: me }, { param: "due_by", initial: today }] });
ui.list("task.summary", { columns: ["status", "tasks", "total_cost"], sort: ["status"] });
ui.list("project.list", { columns: ["name", "tasks.count"] });
ui.list("task.list", { title: { en: "Tasks" }, columns: ["title"], filters: [{ param: "project_id", help: "Choose one." }, { param: "status", help: { en: "Or all." } }] });
ui.detail("task.get", { title: "The task", fields: ["title"] });
ui.choiceSet("label");
ui.choiceSet("label", { id: "labels" });
// Without the names of a service, every name is accepted.
interfaceFor(orders).choiceSet("any");
interfaceFor(orders).detail("any.view", { fields: ["any"], rows: [{ relation: "any", columns: ["any.field"] }] });
interfaceFor(orders).list("any.view", { columns: [], filters: ["any", { param: "other" }] });
interfaceFor(orders).define({ interface: { id: "t", name: { en: "T" }, version: "1" }, client: "any", errors: { Any: "Any." }, screens: [] });

// A list written as const is taken wherever a list is read, and its names are still checked.
const columns = ["title", { field: "status", label: "State" }] as const;
const sort = ["due_on", { field: "title", dir: "desc" }] as const;
const filters = ["status", { param: "project_id", initial: param("project_id") }] as const;
const buttons = [ui.action("task.delete", { label: "Delete", values: { task_id: field("id") } })] as const;
const about = { columns, sort, filters, rowActions: buttons } as const;
ui.list("task.list", about);
ui.list("task.list", { ...about, title: "Tasks" });
ui.detail("task.get", { fields: columns, actions: buttons });
ui.form("task.create", { fields: ["title", { input: "due_on", label: "Due" }] as const });
shop.detail("order.get", { fields: ["number"] as const, rows: [{ relation: "lines", columns: ["quantity", { field: "product.name" }] }] as const });
const names = { value: "id", label: ["number", "customer.name"] } as const;
shop.list("order.list", { columns: ["number"], filters: [{ param: "customer_id", options: shop.options("order.list", names) }] as const });
const screens = [screen("a", { title: "A", show: group([text("Hi"), group(buttons)] as const) })] as const;
ui.define({ interface: { id: "t", name: "T", version: "1" }, client: "web", languages: ["en", "nb"] as const, navigation: [{ screen: "a", label: { en: "A" }, icon: "home" }] as const, screens } as const);
// @ts-expect-error: a column the view does not return, in a list written as const
ui.list("project.list", { columns });
// @ts-expect-error: an input the command does not have, in a list written as const
ui.form("task.create", { fields: ["title", "name"] as const });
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
// @ts-expect-error: a filter with a label, on a param the view does not have
ui.list("task.list", { columns: ["title"], filters: [{ param: "title", label: "Title" }] });
// @ts-expect-error: a filter without its param
ui.list("task.list", { columns: ["title"], filters: [{ label: "Status" }] });
// @ts-expect-error: a help that is not a text
ui.list("task.list", { columns: ["title"], filters: [{ param: "status", help: true }] });
// @ts-expect-error: a title that is not a text
ui.list("task.list", { columns: ["title"], title: 1 });
// @ts-expect-error: a detail has no filters
ui.detail("task.get", { fields: ["title"], filters: ["task_id"] });
// @ts-expect-error: options that were not made by ui.options
shop.list("order.list", { columns: ["number"], filters: [{ param: "customer_id", options: "customer.list" }] });
// @ts-expect-error: options from a view the service does not have
shop.options("client.list", { value: "id", label: "name" });
// @ts-expect-error: an order the view does not offer
ui.list("task.list", { columns: ["title"], sort: ["status"] });
// @ts-expect-error: a field the detail does not have
ui.detail("task.get", { fields: ["label.label"] });
// @ts-expect-error: rows of a relation to one row
shop.detail("order.get", { fields: ["number"], rows: [{ relation: "customer", columns: ["name"] }] });
// @ts-expect-error: rows of a relation the view does not bring along
shop.detail("order.get", { fields: ["number"], rows: [{ relation: "payments", columns: ["amount"] }] });
// @ts-expect-error: a column that the rows of the relation do not have
shop.detail("order.get", { fields: ["number"], rows: [{ relation: "lines", columns: ["product.price"] }] });
// @ts-expect-error: a column that is a field of the row itself, and not of the related rows
shop.detail("order.get", { fields: ["number"], rows: [{ relation: "lines", columns: [{ field: "number" }] }] });
// @ts-expect-error: rows without columns
shop.detail("order.get", { fields: ["number"], rows: [{ relation: "lines" }] });
// @ts-expect-error: rows in a view that brings none along
ui.detail("task.get", { fields: ["title"], rows: [{ relation: "assignee", columns: ["name"] }] });
// @ts-expect-error: rows through a relation to many are not fields of the row
shop.detail("order.get", { fields: ["lines.quantity"] });
// @ts-expect-error: a list has no rows of a relation
shop.list("order.list", { columns: ["number"], rows: [] });
// @ts-expect-error: a confirm that is not a text
shop.form("order.remove", { fields: ["order_id"], confirm: true });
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
ui.define({ ...base, client: "web", errors: { TaskDone: "It is done.", SameStatus: { en: "No change." } } });
// @ts-expect-error: an error that no command of the client declares
ui.define({ ...base, client: "web", errors: { NotDone: "It is not done." } });
// @ts-expect-error: a text for an error that is not a text
ui.define({ ...base, client: "web", errors: { TaskDone: 409 } });
// @ts-expect-error: a choice set the service does not have
ui.choiceSet("area");
// @ts-expect-error: a choice set has no title of its own
ui.choiceSet("label", { title: "Labels" });
// @ts-expect-error: a service without a choice set has none to show
shop.choiceSet("label");
// @ts-expect-error: a label with a field the view does not return
ui.options("user.list", { value: "id", label: ["name", "email"] });
// @ts-expect-error: a total that the view does not have
ui.list("task.summary", { columns: ["status", "average_cost"] });
// @ts-expect-error: the caller and the day are values, and not functions
ui.list("task.due", { columns: ["title"], params: { assignee_id: me() } });
// @ts-expect-error: a list without columns
ui.list("project.list", {});
// @ts-expect-error: an action without a label
ui.action("task.delete", {});
`;

test("the editor marks a name that the service does not have", () => {
  assert.equal(validateService(orders).valid, true);
  writeFileSync(join(dir, "orders.ts"), serviceTypes(orders, { client: "web" }));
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
  assert.ok(
    all.includes(
      '"task.export": { params: never; fields: "id" | "title"; sort: never; relations: {} }',
    ),
  );
  assert.ok(all.includes('clients: "web" | "assistant";'));
  // The version that a command checks is an input like the others.
  assert.ok(
    web.includes(
      '"task.setStatus": { input: "task_id" | "status" | "expected_version"; output: never; errors: "SameStatus" }',
    ),
  );
  // A relation to many rows that a view brings along is written with the fields of one of its
  // rows. A relation to one row is among the fields, and a view that does not include the
  // relation does not have it.
  const shop = serviceTypes(orders);
  assert.ok(
    shop.includes(
      '"order.get": { params: "order_id"; fields: "id" | "number" | "placed_at" | "customer.name"; sort: never; relations: { "lines": "quantity" | "product.name" } }',
    ),
  );
  assert.ok(
    shop.includes(
      '"order.list": { params: "customer_id" | "since"; fields: "id" | "number" | "placed_at" | "customer.name"; sort: "placed_at"; relations: {} }',
    ),
  );
  // Totals are fields, also those of an include that gives one object for each row. An include that
  // gives groups is a relation, with its totals among the fields of a group.
  assert.ok(
    web.includes(
      '"task.summary": { params: never; fields: "status" | "tasks" | "total_cost"; sort: "status"; relations: {} }',
    ),
  );
  assert.ok(web.includes('fields: "id" | "name" | "private" | "tasks.count"; sort: "name"'));
  assert.ok(
    shop.includes(
      '"product.sales": { params: never; fields: "id" | "name"; sort: "name"; relations: { "lines": "quantity" | "count" } }',
    ),
  );
  // A choice set belongs to the clients it lists, and a service can have none.
  assert.ok(all.includes('\n  choice_sets: "label";\n'));
  assert.ok(serviceTypes(service, { client: "assistant" }).includes("\n  choice_sets: never;\n"));
  assert.ok(shop.includes("\n  choice_sets: never;\n"));
  const empty = structuredClone(service);
  delete empty.types;
  assert.ok(serviceTypes(empty, { client: "assistant" }).includes("  enums: {};"));
});
