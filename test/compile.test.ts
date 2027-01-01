import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validate } from "vard-ui-format";
import example from "../examples/tasks/interface.vard-ui.ts";
import {
  compile,
  field,
  fixed,
  group,
  interfaceFor,
  link,
  param,
  screen,
  text,
} from "../src/index.ts";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const service = read("../examples/tasks/vard.json");
const stored = read("../examples/tasks/vard-ui.json");
const ui = interfaceFor(service.service);
const about = { interface: { id: "t", name: "T", version: "1" }, client: "web" };
const one = (show: ReturnType<typeof text>, params?: Record<string, string>) =>
  compile(ui.define({ ...about, screens: [screen("a", { title: "A", params, show })] }));
const components = (doc: any, name = "a") => doc.screens[name].components;

test("the example compiles to its document, which is valid and has no warnings", () => {
  assert.deepEqual(compile(example), stored);
  assert.deepEqual(validate(stored, service), { valid: true, errors: [], warnings: [] });
  assert.deepEqual(compile(example), compile(example));
});

test("the document is a flat list of components, and holds no rule about access", () => {
  assert.deepEqual(Object.keys(components(stored, "project")), [
    "group",
    "link",
    "task_list_list",
    "task_set_status_action",
    "task_create_form",
  ]);
  assert.deepEqual(components(stored, "project").group.children, [
    "link",
    "task_list_list",
    "task_create_form",
  ]);
  assert.deepEqual(components(stored, "project").task_list_list.row_actions, [
    "task_set_status_action",
  ]);
  assert.equal(/permit|forbid|access|visibility|roles/.test(JSON.stringify(stored)), false);
});

test("what is left out gets the default of the language", () => {
  const doc = one(text("Hello"));
  assert.deepEqual(doc.languages, ["en"]);
  assert.equal(doc.start, "a");
  assert.deepEqual(doc.service, { id: "tasks", version: "1.0.0" });
  assert.deepEqual(Object.keys(doc), [
    "format",
    "interface",
    "service",
    "client",
    "languages",
    "start",
    "screens",
  ]);
  assert.deepEqual(doc.screens.a, {
    title: "A",
    root: "text",
    components: { text: { type: "text", text: "Hello" } },
  });
});

test("the short forms are written out", () => {
  const doc = one(
    ui.list("task.list", {
      params: { project_id: param("p") },
      columns: ["title", { field: "status", label: "State" }],
      sort: ["due_on", { field: "title", dir: "desc" }],
      rowActions: [
        ui.form("task.attach", { fields: ["attachment"], values: { task_id: field("id") } }),
      ],
    }),
    { p: "uuid" },
  );
  assert.deepEqual(doc.screens.a!.params, { p: { type: "uuid" } });
  assert.deepEqual(components(doc).task_list_list, {
    type: "list",
    view: "task.list",
    params: { project_id: { param: "p" } },
    columns: [{ field: "title" }, { field: "status", label: "State" }],
    sort: [
      { field: "due_on", dir: "asc" },
      { field: "title", dir: "desc" },
    ],
    row_actions: ["task_attach_form"],
  });
  assert.deepEqual(components(doc).task_attach_form.fields, [{ input: "attachment" }]);
  // Everything in the screen is right. Only a first screen with params is not.
  assert.deepEqual(
    validate(doc, service).errors.map((e) => e.code),
    ["START_PARAMS"],
  );
});

test("ids are made from what a component is, and a chosen id is never taken", () => {
  const doc = one(
    group([
      text("One"),
      text("Two", { id: "text" }),
      text("Three"),
      ui.action("task.setStatus", { label: "A", values: { status: fixed("done") } }),
      ui.action("task.setStatus", { label: "B", values: { status: fixed("todo") } }),
      link("Home", { screen: "a" }),
    ]),
  );
  assert.deepEqual(Object.keys(components(doc)), [
    "group",
    "text_2",
    "text",
    "text_3",
    "task_set_status_action",
    "task_set_status_action_2",
    "link",
  ]);
  assert.equal(components(doc).text.text, "Two");
  assert.equal("id" in components(doc).text, false);
});

test("two components with the same chosen id, and two screens with the same name, are refused", () => {
  assert.throws(
    () => one(group([text("One", { id: "x" }), text("Two", { id: "x" })])),
    /two components with the id "x"/,
  );
  const twice = [
    screen("a", { title: "A", show: text("1") }),
    screen("a", { title: "A", show: text("2") }),
  ];
  assert.throws(() => compile(ui.define({ ...about, screens: twice })), /two screens named "a"/);
});

test("a key the format does not have follows along, so that the validator rejects it", () => {
  const withStyle = one(text("Hello", { style: "color: red" } as object));
  assert.deepEqual(
    validate(withStyle, service).errors.map((e) => `${e.code} ${e.path}`),
    ["UNKNOWN_KEY /screens/a/components/text/style"],
  );
  const withTheme = compile({
    ...ui.define({ ...about, screens: [screen("a", { title: "A", show: text("Hi") })] }),
    theme: {},
  } as any);
  assert.deepEqual(
    validate(withTheme, service).errors.map((e) => `${e.code} ${e.path}`),
    ["UNKNOWN_KEY /theme"],
  );
});

test("without the names of the service every name is accepted, and the validator finds the wrong one", () => {
  const doc = one(ui.list("task.everything", { columns: ["name"] }));
  assert.deepEqual(
    validate(doc, service).errors.map((e) => e.code),
    ["UNKNOWN_VIEW"],
  );
});
