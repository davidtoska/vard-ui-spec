import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { compile as compileService } from "vard-spec";
import ordersSpec from "./fixtures/orders.vard.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
// Inside the package, so that the interface can import it by its own name.
const dir = mkdtempSync(join(root, "test", "cli-"));
after(() => rmSync(dir, { recursive: true, force: true }));
for (const file of ["vard.json", "vard-ui.json", "service.ts", "interface.vard-ui.ts"]) {
  copyFileSync(join(root, "examples/tasks", file), join(dir, file));
}
const run = (...args: string[]) => {
  const result = spawnSync(process.execPath, [join(root, "dist/cli.js"), ...args], {
    cwd: dir,
    encoding: "utf8",
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
};
const read = (file: string) => readFileSync(join(dir, file), "utf8");
const build = ["build", "interface.vard-ui.ts", "--service", "vard.json", "--out"];
const broken = () => {
  const doc = JSON.parse(read("vard-ui.json"));
  doc.screens.projects.components.project_list_list.columns[0].field = "nam";
  writeFileSync(join(dir, "broken.json"), JSON.stringify(doc));
};

test("types writes the names of the service, and --check says when they are out of date", () => {
  assert.equal(run("types", "vard.json", "--client", "web", "--out", "names.ts").code, 0);
  assert.equal(read("names.ts"), read("service.ts"));
  assert.equal(
    run("types", "vard.json", "--client", "web", "--out", "names.ts", "--check").code,
    0,
  );
  const stale = run("types", "vard.json", "--out", "names.ts", "--check");
  assert.deepEqual([stale.code, stale.err], [1, "not up to date: names.ts\n"]);
  assert.equal(read("names.ts"), read("service.ts"));
  const unknown = run("types", "vard.json", "--client", "mobile", "--out", "names.ts");
  assert.equal(unknown.code, 2);
  assert.match(unknown.err, /no client "mobile". It has: web, assistant\./);
  const other = run("types", "vard-ui.json", "--out", "x.ts");
  assert.equal(other.code, 1);
  assert.match(other.err, /^UNSUPPORTED_FORMAT \/format\n/);
  assert.match(
    other.err,
    /\n1 error\(s\)\. vard-ui\.json is not a valid vard\/1 document\. Nothing was written\.\n$/,
  );
  assert.equal(existsSync(join(dir, "x.ts")), false);
});

test("build writes the document, and --check says when it is out of date", () => {
  const built = run(...build, "out.json");
  assert.deepEqual([built.code, built.out, built.err], [0, "", "Wrote out.json\n"]);
  assert.equal(read("out.json"), read("vard-ui.json"));
  assert.equal(run(...build, "out.json", "--check").code, 0);
  writeFileSync(join(dir, "out.json"), "{}\n");
  assert.equal(run(...build, "out.json", "--check").code, 1);
  assert.equal(read("out.json"), "{}\n");
  assert.equal(run(...build, "missing.json", "--check").code, 1);
});

test("two screens with one name are reported in the same form as the rest", () => {
  const source = read("interface.vard-ui.ts").replace('screen("project",', 'screen("projects",');
  writeFileSync(join(dir, "twice.vard-ui.ts"), source);
  const args = ["build", "twice.vard-ui.ts", "--service", "vard.json", "--out", "twice.json"];
  const plain = run(...args);
  assert.deepEqual(
    [plain.code, plain.err],
    [
      1,
      'NOT_COMPILED /screens/projects\n  There are two screens named "projects".\n\n1 error(s). Nothing was written.\n',
    ],
  );
  const result = run(...args, "--json");
  assert.equal(result.code, 1);
  assert.deepEqual(JSON.parse(result.out), {
    valid: false,
    errors: [
      {
        severity: "error",
        code: "NOT_COMPILED",
        path: "/screens/projects",
        message: 'There are two screens named "projects".',
      },
    ],
    warnings: [],
  });
  assert.equal(existsSync(join(dir, "twice.json")), false);
});

test("an interface that is not valid writes nothing, and says where and what instead", () => {
  const source = read("interface.vard-ui.ts").replace(
    /columns: \[\s*"name",\s*"private",/,
    'columns: ["nam" as "name",',
  );
  writeFileSync(join(dir, "wrong.vard-ui.ts"), source);
  const result = run("build", "wrong.vard-ui.ts", "--service", "vard.json", "--out", "wrong.json");
  assert.equal(result.code, 1);
  assert.equal(existsSync(join(dir, "wrong.json")), false);
  assert.equal(
    result.err,
    'UNKNOWN_FIELD /screens/projects/components/project_list_list/columns/0/field\n  The view does not return "nam". It has: id, name, private, tasks.count. Did you mean "name"?\n\n1 error(s). Nothing was written.\n',
  );
  const json = run(
    "build",
    "wrong.vard-ui.ts",
    "--service",
    "vard.json",
    "--out",
    "wrong.json",
    "--json",
  );
  assert.equal(json.code, 1);
  const parsed = JSON.parse(json.out);
  assert.deepEqual(Object.keys(parsed), ["valid", "errors", "warnings"]);
  assert.deepEqual(Object.keys(parsed.errors[0]), ["severity", "code", "path", "message"]);
  assert.deepEqual(
    [parsed.valid, parsed.errors[0].code, parsed.warnings],
    [false, "UNKNOWN_FIELD", []],
  );
});

test("check reads a document, and a warning does not fail it", () => {
  assert.deepEqual(run("check", "vard-ui.json", "--service", "vard.json"), {
    code: 0,
    out: "",
    err: "",
  });
  broken();
  assert.equal(run("check", "broken.json", "--service", "vard.json").code, 1);
  const service = JSON.parse(read("vard.json"));
  service.service.version = "2.0.0";
  writeFileSync(join(dir, "newer.json"), JSON.stringify(service));
  const warned = run("check", "vard-ui.json", "--service", "newer.json");
  assert.equal(warned.code, 0);
  assert.match(warned.err, /^warning: SERVICE_VERSION \/service\/version\n/);
  const json = JSON.parse(run("check", "vard-ui.json", "--service", "newer.json", "--json").out);
  assert.deepEqual([json.valid, json.warnings[0].code], [true, "SERVICE_VERSION"]);
});

test("wrong use gives 2, and says how", () => {
  for (const args of [
    [],
    ["build"],
    ["publish", "x"],
    ["build", "interface.vard-ui.ts"],
    ["check", "vard-ui.json"],
    ["types", "vard.json"],
    ["check", "nothing.json", "--service", "vard.json"],
    ["check", "vard-ui.json", "--service", "nothing.json"],
    ["build", "nothing.ts", "--service", "vard.json", "--out", "x.json"],
    ["build", "service.ts", "--service", "vard.json", "--out", "x.json"],
    ["check", "vard-ui.json", "--service", "vard.json", "--fast"],
    ["check", "vard-ui.json", "vard.json"],
    ["types", "vard.json", "--out", "x.ts", "--json"],
    ["check", "vard-ui.json", "--service", "vard.json", "--check"],
  ]) {
    const result = run(...args);
    assert.equal(result.code, 2, args.join(" "));
    assert.ok(result.err.length > 0);
  }
});

test("--help names every command and every option, and a command only takes its own", () => {
  const help = run("--help");
  assert.deepEqual([help.code, help.err], [0, ""]);
  assert.deepEqual(run("-h"), help);
  assert.ok(help.out.includes("Exit codes: 0 = fine, 1 = not valid or not up to date, 2 = wrong"));
  const options = ["--service", "--out", "--client", "--check", "--json"];
  // Each option is explained on a line of its own.
  for (const option of [...options, "-h, --help"]) {
    assert.match(help.out, new RegExp(`^  ${option}( <[a-z]+>)? +[A-Z]`, "m"), option);
  }
  const value: Record<string, string[]> = {
    "--service": ["vard.json"],
    "--out": ["help.out"],
    "--client": ["web"],
  };
  const files = { types: "vard.json", build: "interface.vard-ui.ts", check: "vard-ui.json" };
  for (const [action, file] of Object.entries(files)) {
    const line = help.out.split("\n").find((l) => l.startsWith(`  vard-ui ${action} <`));
    assert.ok(line, action);
    const takes = options.filter((option) => line.includes(option));
    // What the line says is needed is enough, and each thing in brackets can be added.
    const needed = takes.filter((option) => !line.includes(`[${option}`));
    const base = [action, file, ...needed.flatMap((option) => [option, ...(value[option] ?? [])])];
    assert.equal(run(...base).code, 0, base.join(" "));
    // --check compares with the file of --out, so build is given one with it.
    const out = needed.includes("--out") ? [] : ["--out", ...value["--out"]!];
    for (const option of options) {
      const args = takes.includes(option)
        ? [...base, ...(needed.includes(option) ? [] : [option, ...(value[option] ?? [])])]
        : [...base, option, ...(value[option] ?? [])];
      if (option === "--check" && takes.includes(option)) args.push(...out);
      // The file is written again first, so that --check has something up to date to compare.
      if (option === "--check") run(...base, ...out);
      const result = run(...args);
      if (takes.includes(option)) assert.equal(result.code, 0, args.join(" "));
      else {
        const list = takes.join(", ");
        assert.deepEqual(
          [result.code, result.err],
          [2, `${action} does not take ${option}. It takes: ${list}.\n`],
          args.join(" "),
        );
      }
    }
  }
});

// A service with a relation to many rows, and an interface for it with everything of 0.2.0.
const ORDERS = `
import { field, fixed, group, interfaceFor, param, screen } from "vard-ui-spec";
import { type Service, service } from "./orders.ts";

const ui = interfaceFor<Service>(service);

export default ui.define({
  interface: { id: "orders_web", name: "Orders", version: "1.0.0" },
  client: "web",
  navigation: [{ screen: "orders", label: "Orders" }],
  screens: [
    screen("orders", {
      title: "Orders",
      show: ui.list("order.list", {
        filters: [
          {
            param: "customer_id",
            label: "Customer",
            options: ui.options("customer.list", { value: "id", label: "name" }),
          },
          { param: "since", initial: fixed("2027-01-01T00:00:00Z") },
        ],
        columns: ["number", "customer.name"],
        open: { screen: "order", params: { order_id: field("id") } },
      }),
    }),
    screen("order", {
      title: "Order",
      params: { order_id: "uuid" },
      show: group([
        ui.detail("order.get", {
          params: { order_id: param("order_id") },
          fields: ["number", "customer.name"],
          rows: [{ relation: "lines", title: "Lines", columns: ["quantity", "product.name"] }],
        }),
        ui.form("order.remove", {
          fields: [
            {
              input: "order_id",
              initial: param("order_id"),
              options: ui.options("order.list", { value: "id", label: "number" }),
            },
          ],
          confirm: "Remove the order?",
          after: "back",
        }),
      ]),
    }),
  ],
});
`;

test("filters, rows and confirm are built, and what is wrong in them is told where it is written", () => {
  writeFileSync(join(dir, "orders.json"), JSON.stringify(compileService(ordersSpec)));
  assert.equal(run("types", "orders.json", "--client", "web", "--out", "orders.ts").code, 0);
  assert.ok(read("orders.ts").includes('relations: { "lines": "quantity" | "product.name" } };'));
  const built = (source: string, ...more: string[]) => {
    writeFileSync(join(dir, "orders.vard-ui.ts"), source);
    rmSync(join(dir, "orders-ui.json"), { force: true });
    const args = ["orders.vard-ui.ts", "--service", "orders.json", "--out", "orders-ui.json"];
    return run("build", ...args, ...more);
  };
  assert.deepEqual(built(ORDERS), { code: 0, out: "", err: "Wrote orders-ui.json\n" });
  const doc = JSON.parse(read("orders-ui.json"));
  assert.deepEqual(doc.screens.orders.components.order_list_list.filters, [
    {
      param: "customer_id",
      label: "Customer",
      options: { view: "customer.list", value: "id", label: "name" },
    },
    { param: "since", initial: { value: "2027-01-01T00:00:00Z" } },
  ]);
  assert.deepEqual(doc.screens.order.components.order_get_detail.rows, [
    {
      relation: "lines",
      title: "Lines",
      columns: [{ field: "quantity" }, { field: "product.name" }],
    },
  ]);
  assert.equal(doc.screens.order.components.order_remove_form.confirm, "Remove the order?");
  assert.deepEqual(run("check", "orders-ui.json", "--service", "orders.json"), {
    code: 0,
    out: "",
    err: "",
  });

  // Each mistake, and the whole of what the writer is told.
  const order = "/screens/order/components/order_get_detail";
  const mistakes: [string, string, string][] = [
    [
      'relation: "lines", title',
      'relation: "line", title',
      `UNKNOWN_RELATION ${order}/rows/0/relation\n  The view has no include of a relation to many rows named "line". It has: lines. Did you mean "lines"?\n`,
    ],
    [
      'columns: ["quantity", "product.name"] }',
      'columns: ["quantity"] }, { relation: "lines", columns: ["product.name"] }',
      `RELATION_TWICE ${order}/rows/1/relation\n  "lines" is already shown in rows of this detail. A relation is named once.\n`,
    ],
    [
      'fields: ["number", "customer.name"],',
      'fields: ["number", "lines.quantity"],',
      `UNKNOWN_FIELD ${order}/fields/1/field\n  "lines.quantity" is not a field of the row: "lines" is a relation to many rows. A detail shows them with rows.\n`,
    ],
  ];
  for (const [from, to, told] of mistakes) {
    assert.ok(ORDERS.includes(from), from);
    const result = built(ORDERS.replace(from, to));
    assert.deepEqual(
      [result.code, result.err],
      [1, `${told}\n1 error(s). Nothing was written.\n`],
      to,
    );
    assert.equal(existsSync(join(dir, "orders-ui.json")), false);
  }

  // A view with a param it needs, as a list: the filter can start empty, or with a value.
  const needed = ORDERS.replace('ui.detail("order.get", {', 'ui.list("order.get", {')
    .replace(
      'fields: ["number", "customer.name"],\n          rows',
      'columns: ["number"],\n          rows',
    )
    .replace(/ {10}rows: .*\n/, "");
  const withColumns = (filter: string) => {
    const from = 'params: { order_id: param("order_id") },';
    return built(needed.replace(from, `filters: [${filter}],`), "--json");
  };
  const without = JSON.parse(withColumns("").out);
  assert.deepEqual(without.errors, [
    {
      severity: "error",
      code: "MISSING_PARAM",
      path: "/screens/order/components/order_get_list",
      message:
        'The view needs the param "order_id". Give it a value in params, or make it a filter that the user fills in.',
    },
  ]);
  const choose =
    '{ param: "order_id", help: "Choose one.", options: ui.options("order.list", { value: "id", label: "number" }) }';
  const empty = withColumns(choose);
  assert.equal(empty.code, 0);
  assert.deepEqual(JSON.parse(empty.out), { valid: true, errors: [], warnings: [] });
  // Without options the warning says what the user would have to do.
  const started = withColumns('{ param: "order_id", initial: param("order_id") }');
  assert.equal(started.code, 0);
  assert.deepEqual(JSON.parse(started.out), {
    valid: true,
    errors: [],
    warnings: [
      {
        severity: "warning",
        code: "NO_OPTIONS",
        path: "/screens/order/components/order_get_list/filters/0/param",
        message: 'The user has to type the UUID of "order_id". Give the filter options.',
      },
    ],
  });

  // What is not a component cannot be written as a document.
  const broken = built(ORDERS.replace("ui.form(", "ui.options(").replace("group([", "group([\n"));
  assert.equal(broken.code, 1);
  assert.match(
    broken.err,
    /^NOT_COMPILED \/screens\/order\n {2}In the screen "order", an item of children of the group is not a component, but an object without a type\. /,
  );
});

test("build without --out checks the interface, and writes nothing", () => {
  const args = ["build", "interface.vard-ui.ts", "--service", "vard.json"];
  const told = "Valid. Nothing was written: there is no --out.\n";
  assert.deepEqual(run(...args), { code: 0, out: "", err: told });
  // --check compares with the file of --out, so without one it is wrong use.
  assert.deepEqual(run(...args, "--check"), {
    code: 2,
    out: "",
    err: "build --check needs --out.\n",
  });
  const json = run(...args, "--json");
  assert.deepEqual([json.code, json.err], [0, told]);
  assert.deepEqual(JSON.parse(json.out), { valid: true, errors: [], warnings: [] });
  // What is wrong is told as with --out.
  const wrong = run("build", "wrong.vard-ui.ts", "--service", "vard.json", "--json");
  assert.equal(wrong.code, 1);
  assert.deepEqual(
    JSON.parse(wrong.out).errors.map((e: { code: string }) => e.code),
    ["UNKNOWN_FIELD"],
  );
});

// One small interface for each mistake, and all that the writer is told.
const small = (screens: string, more = "") => `
import { field, fixed, group, interfaceFor, link, param, screen, text } from "vard-ui-spec";
import { type Service, service } from "./service.ts";

const ui = interfaceFor<Service>(service);

export default ui.define({
  interface: { id: "small", name: "Small", version: "1.0.0" },
  client: "web",${more}
  screens: [${screens}],
} as never);
`;
const told = (source: string, ...more: string[]) => {
  writeFileSync(join(dir, "small.vard-ui.ts"), source);
  return run("build", "small.vard-ui.ts", "--service", "vard.json", ...more);
};
const failed = (text: string, count = 1) => [
  1,
  `${text}\n${count} error(s). Nothing was written.\n`,
];

test("a key written as the document has it is refused, with what to write", () => {
  const list = (keys: string) =>
    small(
      `screen("projects", { title: "P", show: ui.list("project.list", { columns: ["name"], ${keys} }) })`,
    );
  const refused = `NOT_COMPILED /screens/projects/components/project_list_list\n  In the screen "projects": The list of "project.list" was given the key "row_actions". Write rowActions.\n`;
  const to = '{ screen: "projects" }';
  for (const keys of [
    "row_actions: []",
    `rowActions: [link("a", ${to})], row_actions: [link("b", ${to})]`,
  ]) {
    const result = told(list(keys));
    assert.deepEqual([result.code, result.err], failed(refused), keys);
  }
  const json = told(list("row_actions: []"), "--json");
  assert.equal(json.code, 1);
  assert.deepEqual(JSON.parse(json.out).errors, [
    {
      severity: "error",
      code: "NOT_COMPILED",
      path: "/screens/projects/components/project_list_list",
      message:
        'In the screen "projects": The list of "project.list" was given the key "row_actions". Write rowActions.',
    },
  ]);
  // The name of the language builds.
  assert.equal(told(list(`rowActions: [link("a", ${to})]`)).code, 0);
});

test("build names the keys as the language writes them, and check as the document has them", () => {
  const one = (show: string, more = "") =>
    small(`screen("projects", { title: "P", show: ${show} })`, more);
  const list = "/screens/projects/components/project_list_list";
  const mistakes: [string, string, number?][] = [
    [
      one('ui.list("project.list", { colums: ["name"] })'),
      `SCHEMA ${list}\n  "columns" is missing.\nUNKNOWN_KEY ${list}/colums\n  "colums" cannot be written here. Use: id, params, title, filters, columns, sort, layout, density, open, rowActions, empty. Did you mean "columns"?\n`,
      2,
    ],
    [
      one('ui.list("project.list", { columns: ["name"], row_action: [] })'),
      `UNKNOWN_KEY ${list}/row_action\n  "row_action" cannot be written here. Use: id, params, title, filters, columns, sort, layout, density, open, rowActions, empty. Did you mean "rowActions"?\n`,
    ],
    [
      one('text("a", { tones: "muted" })'),
      'UNKNOWN_KEY /screens/projects/components/text/tones\n  "tones" cannot be written here. Use: id, tone. Did you mean "tone"?\n',
    ],
    [
      one('text("a"), titel: "x"'),
      'UNKNOWN_KEY /screens/projects/titel\n  "titel" cannot be written here. Use: title, params, show.\n',
    ],
    [
      one('text("a")', '\n  colour: "red",'),
      'UNKNOWN_KEY /colour\n  "colour" cannot be written here. Use: interface, client, languages, start, navigation, enums, errors, screens.\n',
    ],
    [
      one(
        'ui.form("task.create", { fields: ["title", { input: "assignee_id", options: { ...ui.options("user.list", { value: "id", label: "name" }), labl: "name" } }], values: { project_id: fixed("x") } })',
      ),
      'UNKNOWN_KEY /screens/projects/components/task_create_form/fields/1/options/labl\n  "labl" cannot be written here. Use: params, value, label. Did you mean "label"?\n',
    ],
    // fixed() without a value: the writer wrote no key named value.
    [
      one('ui.list("task.list", { columns: ["title"], params: { project_id: fixed(undefined) } })'),
      "SCHEMA /screens/projects/components/task_list_list/params/project_id\n  A value is written with param(...), field(...), output(...), me, today or fixed(...), and fixed(...) needs a value.\n",
    ],
    // A variable written by hand, and one that says who may do something.
    [
      one('ui.list("task.due", { columns: ["title"], params: { assignee_id: { var: "actor" } } })'),
      'UNKNOWN_VARIABLE /screens/projects/components/task_due_list/params/assignee_id\n  There is no variable "actor" here. Write me for who is signed in, or today for the day.\n',
    ],
    [
      one(
        'ui.list("task.due", { columns: ["title"], params: { assignee_id: { var: "actor.role" } } })',
      ),
      'UNKNOWN_VARIABLE /screens/projects/components/task_due_list/params/assignee_id\n  There is no variable "actor.role" here. The service decides who may do what, and the screens follow its answer, so an interface has nothing to read the role for.\n',
    ],
    [
      one('ui.list("project.list", { columns: ["name"], roles: ["admin"] })'),
      `UNKNOWN_KEY ${list}/roles\n  "roles" is not part of the format here. There is nothing to write about who may see or do something. The service decides, and the screens leave out what this user cannot use.\n`,
    ],
    [
      one('ui.choiceSet("label", { title: "Labels" })'),
      'UNKNOWN_KEY /screens/projects/components/label_choice_set/title\n  "title" cannot be written here. Use: id.\n',
    ],
    // One mistake, one error: not one more for the place that points at the id.
    [
      one('group([text("a", { id: "my id!" })])'),
      'SCHEMA /screens/projects/components/my id!\n  "my id!" is not a valid id of a component. Use snake_case with at most 60 characters, such as task_list.\n',
    ],
    [
      one('text("a", { id: "my id!" })'),
      'SCHEMA /screens/projects/components/my id!\n  "my id!" is not a valid id of a component. Use snake_case with at most 60 characters, such as task_list.\n',
    ],
    // A name that is wrong at another place is another mistake, also when it is the same as the id.
    [
      small(
        'screen("projects", { title: "P", params: { "my id!": "string" }, show: text("a", { id: "my id!" }) })',
      ),
      'SCHEMA /screens/projects/params/my id!\n  "my id!" is not a valid name here. Use snake_case with at most 60 characters, such as task_list.\nSCHEMA /screens/projects/components/my id!\n  "my id!" is not a valid id of a component. Use snake_case with at most 60 characters, such as task_list.\n',
      2,
    ],
    // A component written by hand has the keys of the document, and is told those.
    [
      one('{ type: "list", view: "project.list", columns: [{ field: "name" }], rowActions: [] }'),
      `UNKNOWN_KEY ${list}/rowActions\n  "rowActions" is not part of the format here. Use: type, view, params, title, filters, columns, sort, layout, density, open, row_actions, empty. Did you mean "row_actions"?\n`,
    ],
    // No screens: start may be left out, so nothing is said about it.
    [small(""), "SCHEMA /screens\n  Must not be empty.\n"],
  ];
  for (const [source, text, count] of mistakes) {
    const result = told(source);
    assert.deepEqual([result.code, result.err], failed(text, count), source);
  }
  // check reads a document, and says what the document has.
  const doc = JSON.parse(read("vard-ui.json"));
  doc.screens.projects.components.project_list_list.colums = [];
  writeFileSync(join(dir, "keys.json"), JSON.stringify(doc));
  const checked = run("check", "keys.json", "--service", "vard.json");
  assert.equal(checked.code, 1);
  assert.ok(
    checked.err.includes(
      '"colums" is not part of the format here. Use: type, view, params, title, filters, columns, sort, layout, density, open, row_actions, empty.',
    ),
  );
});

test("a file that cannot be loaded is told with the place in it", () => {
  const source = small('screen("projects", { title: "P", show: text("a") })');
  const place = (line: string) => `\nat ${join(dir, "small.vard-ui.ts")}:${line}\n`;
  // A comma is missing after the client.
  const comma = told(source.replace('client: "web",', 'client: "web"'));
  assert.equal(comma.code, 2);
  assert.match(comma.err, /^Cannot load small\.vard-ui\.ts: /);
  assert.ok(comma.err.endsWith(place("10")), comma.err);
  const name = told(source.replace("ui.define(", "uii.define("));
  assert.deepEqual(
    [name.code, name.err],
    [2, `Cannot load small.vard-ui.ts: uii is not defined${place("7:16")}`],
  );
  const thrown = told(source.replace("const ui =", 'throw new Error("No.");\nconst ui ='));
  assert.deepEqual(
    [thrown.code, thrown.err],
    [2, `Cannot load small.vard-ui.ts: No.${place("5:7")}`],
  );
  // A path with a parenthesis, which the stack has as it is.
  mkdirSync(join(dir, "a (b)"));
  copyFileSync(join(dir, "service.ts"), join(dir, "a (b)", "service.ts"));
  writeFileSync(
    join(dir, "a (b)", "small.vard-ui.ts"),
    source.replace("ui.define(", "uii.define("),
  );
  const inside = run("build", "a (b)/small.vard-ui.ts", "--service", "vard.json");
  assert.deepEqual(
    [inside.code, inside.err],
    [
      2,
      `Cannot load a (b)/small.vard-ui.ts: uii is not defined\nat ${join(dir, "a (b)", "small.vard-ui.ts")}:7:16\n`,
    ],
  );
});
