// Every object in JavaScript has a `constructor`, a `toString` and more, and a service can use them
// as names. Here such a name stands in every place a name can stand.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { validate as validateService } from "vard-format";
import { validate } from "vard-ui-format";
import {
  compile,
  fixed,
  group,
  interfaceFor,
  type Node,
  screen,
  serviceTypes,
  text,
} from "../src/index.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
// Inside the package, so that the files can import it by its own name.
const dir = mkdtempSync(join(root, "test", "names-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const run = (...args: string[]) => {
  const result = spawnSync(process.execPath, [join(root, "dist/cli.js"), ...args], {
    cwd: dir,
    encoding: "utf8",
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
};

const all = { permit: [{ lit: true }], forbid: [] };
const clients = ["constructor"];
const string = { type: "string", constraints: { max_len: 80 } };
const id = { type: "uuid", references: "Thing" };
const byId = { op: "eq", left: { var: "row.id" }, right: { var: "param.constructor" } };
const same = { op: "eq", left: { var: "target.constructor" }, right: { lit: "x" } };
const command = {
  access: all,
  clients,
  idempotency: "optional",
  output: {},
  errors: {},
  reads: [],
  emits: [],
};
const service: any = {
  format: "vard/1",
  service: { id: "constructor", name: "Names", version: "1.0.0" },
  clients: {
    constructor: { label: "Web", auth: "session", actor_kind: "user" },
    other: { label: "Other", auth: "session", actor_kind: "user" },
  },
  roles: ["constructor"],
  types: { Constructor: { values: ["constructor", "toString", "hasOwnProperty", "valueOf"] } },
  choice_sets: { constructor: { clients, managed_by_roles: ["constructor"] } },
  entities: {
    User: { fields: { name: string }, visibility: { row: all, open: ["name"] } },
    Thing: {
      fields: { constructor: string, state: { type: "Constructor" } },
      visibility: { row: all, open: ["constructor", "state"] },
    },
    Part: {
      fields: { constructor_id: { ...id, on_delete: "cascade" }, name: string },
      visibility: { row: all, open: ["constructor_id", "name"] },
    },
    Box: {
      fields: { name: string },
      relations: { constructor: { target: "Lid", foreign_key: "box_id" } },
      visibility: { row: all, open: ["name"] },
    },
    Lid: {
      fields: {
        box_id: { type: "uuid", references: "Box", on_delete: "cascade" },
        constructor: string,
      },
      visibility: { row: all, open: ["box_id", "constructor"] },
    },
  },
  views: {
    constructor: {
      from: "Thing",
      clients,
      fields: ["id", "constructor", "state"],
      sort_by: ["constructor"],
      params: { constructor: { ...string, optional: true } },
      where: {
        op: "or",
        args: [
          { op: "is_null", arg: { var: "param.constructor" } },
          { op: "eq", left: { var: "row.constructor" }, right: { var: "param.constructor" } },
        ],
      },
    },
    toString: {
      from: "Part",
      clients,
      fields: ["id", "name"],
      include: { constructor: { fields: ["constructor"] } },
    },
    valueOf: {
      from: "Box",
      clients,
      params: { constructor: { type: "uuid", references: "Box" } },
      where: byId,
      fields: ["id", "name"],
      include: { constructor: { fields: ["constructor"] } },
    },
    "constructor.constructor": {
      from: "User",
      clients,
      fields: ["name"],
      sort_by: ["name"],
      totals: { constructor: { op: "count" } },
    },
    // It has nothing with such a name.
    plain: { from: "Box", clients: [...clients, "other"], fields: ["id", "name"] },
  },
  commands: {
    constructor: {
      ...command,
      input: { constructor: string, state: { type: "Constructor" } },
      output: { constructor: { type: "uuid" } },
      writes: { Thing: { create: ["constructor", "state"] } },
    },
    toString: {
      ...command,
      input: { constructor: id },
      target: { entity: "Thing", by: "constructor" },
      errors: { Constructor: { status: 409, when: same } },
      writes: { Thing: { delete: true } },
    },
    plain: {
      ...command,
      clients: [...clients, "other"],
      input: { name: string },
      writes: { Box: { create: ["name"] } },
    },
  },
};
for (const view of Object.values<any>(service.views)) view.sort_by ??= ["id"];
writeFileSync(join(dir, "vard.json"), JSON.stringify(service));

const WRITTEN = `
import { field, fixed, group, interfaceFor, output, param, screen, text } from "vard-ui-spec";
import { type Service, service } from "./service.ts";
const ui = interfaceFor<Service>(service);
export default ui.define({
  interface: { id: "constructor", name: "Names", version: "1" },
  client: "constructor",
  navigation: [{ screen: "constructor", label: "Names" }],
  enums: { Constructor: { constructor: "C", toString: "T", hasOwnProperty: "H", valueOf: "V" } },
  errors: { Constructor: "It is one." },
  screens: [
    screen("constructor", {
      title: "Names",
      show: group([
        ui.list("constructor", {
          columns: ["constructor", { field: "state" }],
          sort: ["constructor"],
          filters: ["constructor"],
          rowActions: [ui.action("toString", { label: "Delete", values: { constructor: field("id") } })],
        }),
        ui.list("constructor", { columns: ["constructor"], params: { constructor: fixed("x") } }),
        ui.list("toString", { columns: ["constructor.constructor"] }),
        ui.list("constructor.constructor", { columns: ["constructor"] }),
        ui.list("plain", { columns: ["name"], open: { screen: "box", params: { constructor: field("id") } } }),
        ui.form("constructor", {
          fields: ["constructor", "state"],
          after: { screen: "box", params: { constructor: output("constructor") } },
        }),
        ui.form("toString", {
          fields: [{ input: "constructor", options: ui.options("constructor", { value: "id", label: "constructor" }) }],
        }),
        ui.choiceSet("constructor"),
        text("Names", { id: "constructor" }),
      ]),
    }),
    screen("box", {
      title: "Box",
      params: { constructor: "uuid" },
      show: ui.detail("valueOf", {
        id: "constructor",
        fields: ["name"],
        params: { constructor: param("constructor") },
        rows: [{ relation: "constructor", columns: ["constructor"] }],
      }),
    }),
  ],
});
`;
const WRONG = `
import { fixed, interfaceFor } from "vard-ui-spec";
import { type Service, service } from "./service.ts";
const ui = interfaceFor<Service>(service);
// What every object has is not a name of a view, a field, a param or an input that has none.
// @ts-expect-error: a view the service does not have
ui.list("hasOwnProperty", { columns: [] });
// @ts-expect-error: a field the view does not have
ui.list("plain", { columns: ["constructor"] });
// @ts-expect-error: a param the view does not have
ui.list("plain", { columns: ["name"], filters: ["constructor"] });
// @ts-expect-error: a relation the view does not have
ui.detail("plain", { fields: ["name"], rows: [{ relation: "constructor", columns: ["constructor"] }] });
// @ts-expect-error: a command the service does not have
ui.action("valueOf", { label: "No" });
// @ts-expect-error: an input the command does not have
ui.form("plain", { fields: ["constructor"] });
// @ts-expect-error: a value that is not a value
ui.action("toString", { label: "No", values: { constructor: "x" } });
`;

test("types, build and check take a name that every object has, in every place", () => {
  assert.deepEqual(validateService(service), { valid: true, errors: [], warnings: [] });
  const types = run("types", "vard.json", "--client", "constructor", "--out", "service.ts");
  assert.deepEqual([types.code, types.err], [0, "Wrote service.ts\n"]);
  const names = readFileSync(join(dir, "service.ts"), "utf8");
  for (const line of [
    'clients: "constructor";',
    '"constructor": { params: "constructor"; fields: "id" | "constructor" | "state"; sort: "constructor"; relations: {} };',
    '"toString": { params: never; fields: "id" | "name" | "constructor.constructor"; sort: "id"; relations: {} };',
    '"valueOf": { params: "constructor"; fields: "id" | "name"; sort: "id"; relations: { "constructor": "constructor" } };',
    '"constructor.constructor": { params: never; fields: "name" | "constructor"; sort: "name"; relations: {} };',
    '"plain": { params: never; fields: "id" | "name"; sort: "id"; relations: {} };',
    '"constructor": { input: "constructor" | "state"; output: "constructor"; errors: never };',
    '"toString": { input: "constructor"; output: never; errors: "Constructor" };',
    '"Constructor": "constructor" | "toString" | "hasOwnProperty" | "valueOf";',
    'choice_sets: "constructor";',
  ])
    assert.ok(names.includes(line), line);

  writeFileSync(join(dir, "names.vard-ui.ts"), WRITTEN);
  writeFileSync(join(dir, "wrong.ts"), WRONG);
  writeFileSync(join(dir, "tsconfig.json"), '{"extends":"../../tsconfig.json","include":["."]}');
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", dir], {
    stdio: ["ignore", "inherit", "inherit"],
  });

  const args = ["names.vard-ui.ts", "--service", "vard.json", "--json"];
  const built = run("build", ...args, "--out", "vard-ui.json");
  assert.deepEqual(JSON.parse(built.out), { valid: true, errors: [], warnings: [] });
  assert.equal(built.code, 0);
  assert.equal(run("check", "vard-ui.json", "--service", "vard.json").code, 0);
  const doc = JSON.parse(readFileSync(join(dir, "vard-ui.json"), "utf8"));
  assert.deepEqual(Object.keys(doc.screens), ["constructor", "box"]);
  assert.equal(doc.start, "constructor");
  assert.deepEqual(Object.keys(doc.screens.constructor.components), [
    "group",
    "constructor_list",
    "to_string_action",
    "constructor_list_2",
    "to_string_list",
    "constructor_constructor_list",
    "plain_list",
    "constructor_form",
    "to_string_form",
    "constructor_choice_set",
    "constructor",
  ]);
  assert.deepEqual(doc.screens.box, {
    title: "Box",
    params: { constructor: { type: "uuid" } },
    root: "constructor",
    components: {
      constructor: {
        type: "detail",
        view: "valueOf",
        fields: [{ field: "name" }],
        params: { constructor: { param: "constructor" } },
        rows: [{ relation: "constructor", columns: [{ field: "constructor" }] }],
      },
    },
  });
});

const ui = interfaceFor(service.service);
const about = { interface: { id: "t", name: "T", version: "1" } };
const build = (show: Node, client = "constructor", name = "a") =>
  compile(ui.define({ ...about, client, screens: [screen(name, { title: "A", show })] }));
const errors = (doc: unknown, of = service) =>
  validate(doc, of).errors.map((e) => [e.code, e.path.replace("/screens/a/components", "")]);

test("a client that is not in the service is not found in what every object has", () => {
  const plain = structuredClone(service);
  plain.clients = { other: service.clients.other };
  plain.views = { plain: { ...service.views.plain, clients: ["other"] } };
  plain.commands = { plain: { ...service.commands.plain, clients: ["other"] } };
  delete plain.choice_sets;
  assert.deepEqual(validateService(plain).errors, []);
  writeFileSync(join(dir, "plain.json"), JSON.stringify(plain));
  for (const name of ["constructor", "toString", "__proto__"]) {
    const asked = run("types", "plain.json", "--client", name, "--out", "plain.ts");
    assert.deepEqual(
      [asked.code, asked.err],
      [2, `The service has no client "${name}". It has: other.\n`],
    );
  }
  assert.equal(existsSync(join(dir, "plain.ts")), false);
  // What the service gives to another client is not among the names either.
  const other = serviceTypes(service, { client: "other" });
  const open = other.slice(other.indexOf("  views:"), other.indexOf("  enums:"));
  assert.ok(open.includes('"plain"'));
  assert.ok(!/constructor|toString|valueOf/.test(open));
  assert.ok(other.includes("choice_sets: never;"));
});

test("a name that only JavaScript has is not found, wherever it is asked for", () => {
  const list = (input: object) => build(ui.list("plain", { columns: ["name"], ...input }));
  const name = "constructor";
  assert.deepEqual(errors(list({ columns: [name] })), [
    ["UNKNOWN_FIELD", "/plain_list/columns/0/field"],
  ]);
  assert.deepEqual(errors(list({ params: { [name]: fixed("x") } })), [
    ["UNKNOWN_PARAM", `/plain_list/params/${name}`],
  ]);
  assert.deepEqual(errors(list({ filters: [name] })), [["UNKNOWN_PARAM", "/plain_list/filters/0"]]);
  assert.deepEqual(errors(list({ open: { screen: name } })), [
    ["UNKNOWN_SCREEN", "/plain_list/open/screen"],
  ]);
  assert.deepEqual(errors(build(ui.form("plain", { fields: ["name", name] }))), [
    ["UNKNOWN_INPUT", "/plain_form/fields/1/input"],
  ]);
  assert.deepEqual(errors(build(ui.list("hasOwnProperty", { columns: ["name"] }))), [
    ["UNKNOWN_VIEW", "/has_own_property_list/view"],
  ]);
  assert.deepEqual(errors(build(ui.action("hasOwnProperty", { label: "A" }))), [
    ["UNKNOWN_COMMAND", "/has_own_property_action/command"],
  ]);
});

test("a name that is not valid is in the document, also __proto__, so that it is told", () => {
  const given = (value: object): any =>
    JSON.parse(JSON.stringify(value).replaceAll("PROTO", "__proto__"));
  const component = build(group([text("One", { id: "__proto__" }), text("Two")]));
  assert.deepEqual(Object.keys(component.screens.a!.components), ["group", "__proto__", "text"]);
  const named = build(text("One"), "constructor", "__proto__");
  assert.deepEqual(Object.keys(named.screens), ["__proto__"]);
  const key = build(given({ type: "text", text: "One", PROTO: "x" }));
  assert.deepEqual(Object.keys(key.screens.a!.components.text!), ["type", "text", "__proto__"]);
  const bound = build(
    ui.list("plain", { columns: ["name"], params: given({ PROTO: { value: 1 } }) }),
  );
  assert.deepEqual(Object.keys((bound.screens.a!.components.plain_list as any).params), [
    "__proto__",
  ]);
  for (const doc of [component, named, key, bound])
    assert.equal(validate(doc, service).valid, false);
  const twice = [screen("__proto__", { title: "A", show: text("1") })];
  assert.throws(
    () => compile(ui.define({ ...about, client: "constructor", screens: [...twice, ...twice] })),
    /two screens named "__proto__"/,
  );
  assert.throws(
    () => build(group([text("1", { id: "constructor" }), text("2", { id: "constructor" })])),
    /two components with the id "constructor"/,
  );
});

test("the messages of build are about what is written, also with such a name", () => {
  const source = (show: string) => `
import { field, group, interfaceFor, screen, text } from "vard-ui-spec";
const ui: any = interfaceFor({ id: "constructor", version: "1.0.0" });
export default ui.define({
  interface: { id: "t", name: "T", version: "1" },
  client: "constructor",
  screens: [screen("constructor", { title: "A", show: ${show} })],
});`;
  const told = (show: string) => {
    writeFileSync(join(dir, "told.vard-ui.ts"), source(show));
    const result = run("build", "told.vard-ui.ts", "--service", "vard.json", "--json");
    assert.deepEqual([result.code, result.err], [1, ""]);
    return JSON.parse(result.out).errors.map((e: any) => [e.code, e.path, e.message]);
  };
  const at = "/screens/constructor/components";
  const keys = "Use: id, text, tone.";
  for (const key of ["constructor", "toString", "__proto__"]) {
    // A key that no component has, in a component with the id "constructor".
    assert.deepEqual(told(`text("A", { id: "constructor", ["${key}"]: "x" })`), [
      [
        "UNKNOWN_KEY",
        `${at}/constructor/${key}`,
        `"${key}" cannot be written here. ${keys.replace("text, ", "")}`,
      ],
    ]);
  }
  // A type that only JavaScript has is not a type of component.
  for (const type of ["constructor", "toString", "__proto__"]) {
    const [error, ...rest] = told(`{ type: "${type}", id: "constructor" }`);
    assert.deepEqual([error.slice(0, 2), rest], [["SCHEMA", `${at}/constructor`], []]);
    assert.match(error[2], /^"type" must be one of: list, /);
  }
  // One mistake is told once, where the id is given.
  const [bad, ...more] = told(`group([text("A", { id: "__proto__" })], { id: "constructor" })`);
  assert.deepEqual([bad.slice(0, 2), more], [["SCHEMA", `${at}/__proto__`], []]);
  assert.match(bad[2], /^"__proto__" is not a valid id of a component\./);
});
