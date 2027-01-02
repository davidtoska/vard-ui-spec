import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validate as validateService } from "vard-format";
import { compile as compileService } from "vard-spec";
import { validate } from "vard-ui-format";
import example from "../examples/tasks/interface.vard-ui.ts";
import {
  compile,
  field,
  fixed,
  group,
  interfaceFor,
  link,
  me,
  type Node,
  output,
  param,
  screen,
  text,
  today,
} from "../src/index.ts";
import ordersSpec from "./fixtures/orders.vard.ts";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const service = read("../examples/tasks/vard.json");
const stored = read("../examples/tasks/vard-ui.json");
const ui = interfaceFor(service.service);
const about = { interface: { id: "t", name: "T", version: "1" }, client: "web" };
const one = (show: ReturnType<typeof text>, params?: Record<string, string>) =>
  compile(ui.define({ ...about, screens: [screen("a", { title: "A", params, show })] }));
const components = (doc: any, name = "a") => doc.screens[name].components;

// A service where a view brings rows of a relation to many along, and a list has params to filter by.
const orders = compileService(ordersSpec);
const shop = interfaceFor(orders.service);
const customers = shop.options("customer.list", { value: "id", label: "name" });
/** The screen `order`, opened with `order_id`, in an interface that is valid around it. */
const order = (show: Node) =>
  compile(
    shop.define({
      ...about,
      screens: [
        screen("orders", {
          title: "Orders",
          show: shop.list("order.list", {
            id: "all",
            columns: ["number"],
            open: { screen: "order", params: { order_id: field("id") } },
          }),
        }),
        screen("order", { title: "Order", params: { order_id: "uuid" }, show }),
      ],
    }),
  );
/** What the validator finds in the screen `order`: the code, the path inside the component, and the message. */
const found = (show: Node) => {
  const result = validate(order(show), orders);
  return [...result.errors, ...result.warnings].map((d) => [
    d.code,
    d.path.replace(/^\/screens\/order\/components\/[a-z_0-9]+/, ""),
    d.message,
  ]);
};
const detail = (rows: unknown, fields: string[] = ["number"]) =>
  shop.detail("order.get", { params: { order_id: param("order_id") }, fields, rows: rows as [] });
const list = (filters: unknown, params?: Record<string, ReturnType<typeof param>>) =>
  shop.list("order.list", { columns: ["number"], filters: filters as [], params });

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

test("a filter is passed on as it is written: a name, or an object as a form field is", () => {
  const since = { param: "since", label: { en: "Since" }, initial: fixed("2027-01-01T00:00:00Z") };
  const doc = order(list(["since", { param: "customer_id", options: customers }]));
  assert.deepEqual(components(doc, "order").order_list_list, {
    type: "list",
    view: "order.list",
    filters: ["since", { param: "customer_id", options: customers }],
    columns: [{ field: "number" }],
  });
  assert.equal(orders.service.id, "orders");
  assert.equal(validateService(orders).valid, true);
  assert.deepEqual(found(list([since, { param: "customer_id", options: customers }])), []);
  // A param the view needs can be a filter, when the filter starts with a value.
  const needed = { param: "order_id", initial: param("order_id"), label: "Order" };
  const options = shop.options("order.list", { value: "id", label: "number" });
  assert.deepEqual(
    found(shop.list("order.get", { columns: ["number"], filters: [{ ...needed, options }] })),
    [],
  );
});

test("a filter that is wrong is found where it is written", () => {
  assert.deepEqual(found(list(["customer_id"])), [
    [
      "NO_OPTIONS",
      "/filters/0",
      'The user has to type the UUID of "customer_id". Write the filter as an object with param and options.',
    ],
  ]);
  const codes = (show: Node) => found(show).map(([code, path]) => `${code} ${path}`);
  assert.deepEqual(codes(list([{ param: "customer_id" }])), ["NO_OPTIONS /filters/0/param"]);
  assert.deepEqual(codes(list(["since", { param: "since" }])), ["PARAM_TWICE /filters/1/param"]);
  assert.deepEqual(codes(list(["since"], { since: fixed("2027-01-01T00:00:00Z") })), [
    "PARAM_TWICE /filters/0",
  ]);
  assert.deepEqual(codes(list([{ param: "sinc" }])), ["UNKNOWN_PARAM /filters/0/param"]);
  assert.deepEqual(codes(list([{ param: "since", initial: field("placed_at") }])), [
    "ROW_NEEDED /filters/0/initial",
  ]);
  assert.deepEqual(codes(list([{ param: "since", initial: output("at") }])), [
    "OUTPUT_NEEDED /filters/0/initial",
  ]);
  assert.deepEqual(codes(list([{ param: "since", initial: param("order_id") }])), [
    "WRONG_TYPE /filters/0/initial",
  ]);
  assert.deepEqual(codes(list([{ param: "since", initial: fixed("yesterday") }])), [
    "WRONG_VALUE /filters/0/initial",
  ]);
  const names = shop.options("customer.list", { value: "name", label: "name" });
  assert.deepEqual(codes(list([{ param: "customer_id", options: names }])), [
    "WRONG_TYPE /filters/0/options/value",
  ]);
  // The help of a filter is a text like the others, and a key beside it is still unknown.
  assert.deepEqual(codes(list([{ param: "since", help: { nb: "Velg en dag." } }])), [
    "UNKNOWN_LANGUAGE /filters/0/help/nb",
    "MISSING_TEXT /filters/0/help",
  ]);
  assert.deepEqual(codes(list([{ param: "since", helps: "Choose a day." }])), [
    "UNKNOWN_KEY /filters/0/helps",
  ]);
  // A param the view needs, in neither params nor filters.
  assert.deepEqual(found(shop.list("order.get", { columns: ["number"] })), [
    [
      "MISSING_PARAM",
      "",
      'The view needs the param "order_id". Give it a value in params, or make it a filter that the user fills in.',
    ],
  ]);
});

test("a param the view needs can be a filter that starts empty, in a list", () => {
  const options = shop.options("order.list", { value: "id", label: "number" });
  const filter = { param: "order_id", help: { en: "Choose an order." }, options } as const;
  const show = shop.list("order.get", { columns: ["number"], filters: [filter] });
  assert.deepEqual(found(show), []);
  assert.deepEqual(components(order(show), "order").order_get_list.filters, [filter]);
  // A name alone is enough for the list to be valid. The warning is about typing an id.
  assert.deepEqual(
    found(shop.list("order.get", { columns: ["number"], filters: ["order_id"] })).map(
      ([code, path]) => `${code} ${path}`,
    ),
    ["NO_OPTIONS /filters/0"],
  );
  // A detail has no filters, and never waits.
  const codes = found(shop.detail("order.get", { fields: ["number"], filters: [filter] } as never));
  assert.deepEqual(codes, [
    [
      "UNKNOWN_KEY",
      "/filters",
      '"filters" is not part of the format here. Only a list has filters. Anything else gets its values from params, such as a param of the screen.',
    ],
  ]);
});

test("a filter on a choice set that does not list the client is refused, as a form field is", () => {
  const other = structuredClone(service);
  other.views["task.list"].params.label_id = {
    type: "uuid",
    choice_set: "label",
    nullable: false,
    optional: true,
  };
  const codes = (clients: string[]) => {
    other.choice_sets.label.clients = clients;
    const params = { project_id: fixed("0190a5c0-0000-7000-8000-000000000001") };
    const show = ui.list("task.list", { params, filters: ["label_id"], columns: ["title"] });
    return validate(one(show), other).errors.map((e) => `${e.code} ${e.path}`);
  };
  assert.deepEqual(codes(["web"]), []);
  assert.deepEqual(codes(["assistant"]), [
    "NOT_FOR_CLIENT /screens/a/components/task_list_list/filters/0",
  ]);
});

test("lists written as const give the same document, and are not changed", () => {
  const columns = ["title", { field: "status", label: "State" }] as const;
  const sort = ["due_on"] as const;
  const frozen = Object.freeze([...columns]);
  const label = Object.freeze(["id", "name"] as const);
  const options = ui.options("user.list", { value: "id", label });
  const show = (fields: typeof columns | typeof frozen) =>
    group(
      Object.freeze([
        ui.list("task.list", {
          columns: fields,
          sort,
          filters: [{ param: "assignee_id", options }],
        }),
      ]),
    );
  assert.deepEqual(one(show(frozen)), one(show(columns)));
  assert.deepEqual(components(one(show(columns))).task_list_list, {
    type: "list",
    view: "task.list",
    filters: [
      { param: "assignee_id", options: { view: "user.list", value: "id", label: ["id", "name"] } },
    ],
    columns: [{ field: "title" }, { field: "status", label: "State" }],
    sort: [{ field: "due_on", dir: "asc" }],
  });
});

test("a list and a detail have a title, which is a text", () => {
  const title = { en: "Orders" };
  const params = { order_id: param("order_id") };
  const both = (given: typeof title | Record<string, string>) =>
    group([
      shop.list("order.list", { title: given as typeof title, columns: ["number"] }),
      shop.detail("order.get", { title: given as typeof title, params, fields: ["number"] }),
    ]);
  const doc = components(order(both(title)), "order");
  assert.deepEqual(doc.order_list_list, {
    type: "list",
    view: "order.list",
    title,
    columns: [{ field: "number" }],
  });
  assert.deepEqual(doc.order_get_detail.title, title);
  assert.deepEqual(found(both(title)), []);
  assert.deepEqual(
    found(both({ nb: "Ordrer" })).map(([code, path]) => `${code} ${path}`),
    [
      "UNKNOWN_LANGUAGE /title/nb",
      "MISSING_TEXT /title",
      "UNKNOWN_LANGUAGE /title/nb",
      "MISSING_TEXT /title",
    ],
  );
});

test("rows of a detail have their columns written out, and are checked against the relation", () => {
  const lines = {
    relation: "lines",
    title: "Lines",
    columns: ["quantity", { field: "product.name", label: "Product" }],
    empty: "No lines yet.",
  };
  const doc = order(detail([lines]));
  assert.deepEqual(components(doc, "order").order_get_detail, {
    type: "detail",
    view: "order.get",
    params: { order_id: { param: "order_id" } },
    fields: [{ field: "number" }],
    rows: [
      {
        relation: "lines",
        title: "Lines",
        columns: [{ field: "quantity" }, { field: "product.name", label: "Product" }],
        empty: "No lines yet.",
      },
    ],
  });
  assert.deepEqual(validate(doc, orders), { valid: true, errors: [], warnings: [] });

  assert.deepEqual(found(detail([{ relation: "line", columns: ["quantity"] }])), [
    [
      "UNKNOWN_RELATION",
      "/rows/0/relation",
      'The view has no include of a relation to many rows named "line". It has: lines. Did you mean "lines"?',
    ],
  ]);
  // A relation to one row is not rows: its fields are fields of the row.
  assert.deepEqual(found(detail([{ relation: "customer", columns: ["name"] }])), [
    [
      "UNKNOWN_RELATION",
      "/rows/0/relation",
      '"customer" gives at most one row, and its fields are fields of the row. rows is for an include of a relation to many rows, and the view has these: lines.',
    ],
  ]);
  assert.deepEqual(
    found(detail([lines, { relation: "lines", columns: ["quantity"] }])).map(([code, path]) => [
      code,
      path,
    ]),
    [["RELATION_TWICE", "/rows/1/relation"]],
  );
  assert.deepEqual(found(detail([{ relation: "lines", columns: ["quantty", "number"] }])), [
    [
      "UNKNOWN_FIELD",
      "/rows/0/columns/0/field",
      'The relation "lines" does not return "quantty". It has: quantity, product.name. Did you mean "quantity"?',
    ],
    [
      "UNKNOWN_FIELD",
      "/rows/0/columns/1/field",
      'The relation "lines" does not return "number". It has: quantity, product.name.',
    ],
  ]);
  // The rows are not fields of the row, and the message says where they go.
  assert.deepEqual(found(detail(undefined, ["number", "lines.quantity"])), [
    [
      "UNKNOWN_FIELD",
      "/fields/1/field",
      '"lines.quantity" is not a field of the row: "lines" is a relation to many rows. A detail shows them with rows.',
    ],
  ]);
  // Only a detail has rows.
  assert.deepEqual(
    found(shop.list("order.list", { columns: ["number"], rows: [] } as never)).map(
      ([code, path]) => [code, path],
    ),
    [["UNKNOWN_KEY", "/rows"]],
  );
});

test("a form can ask first, as an action can", () => {
  const form = (confirm: unknown) =>
    shop.form("order.remove", {
      fields: ["order_id"],
      submit: "Remove",
      confirm: confirm as string,
      after: "back",
    });
  const doc = order(form({ en: "Remove the order?" }));
  assert.deepEqual(components(doc, "order").order_remove_form, {
    type: "form",
    command: "order.remove",
    fields: [{ input: "order_id" }],
    submit: "Remove",
    confirm: { en: "Remove the order?" },
    after: "back",
  });
  assert.deepEqual(
    found(form("Remove the order?")).map(([code]) => code),
    ["NO_OPTIONS"],
  );
  assert.deepEqual(
    found(form(true)).map(([code, path]) => `${code} ${path}`),
    ["SCHEMA /confirm"],
  );
});

/** What the validator finds in a screen of the tasks service, without the path to the component. */
const wrong = (show: Node, from = service) => {
  const result = validate(one(show), from);
  return [...result.errors, ...result.warnings].map(
    (d) => `${d.code} ${d.path.replace(/^\/screens\/a\/components\/[a-z_0-9]+/, "")}`,
  );
};

test("the caller and the day are values, and can be used everywhere in a screen", () => {
  const show = group([
    ui.list("task.due", {
      filters: [
        {
          param: "assignee_id",
          initial: me,
          options: ui.options("user.list", { value: "id", label: "name" }),
        },
        { param: "due_by", initial: today },
      ],
      columns: ["title"],
      rowActions: [
        ui.action("task.update", {
          label: "Take it",
          values: {
            task_id: field("id"),
            expected_version: field("version"),
            title: field("title"),
            due_on: today,
            assignee_id: me,
          },
        }),
      ],
    }),
    ui.list("task.due", { params: { assignee_id: me }, columns: ["title"] }),
    ui.form("task.create", {
      fields: ["title", { input: "due_on", initial: today }],
      values: { project_id: fixed("00000000-0000-4000-8000-000000000001"), assignee_id: me },
    }),
  ]);
  const made = components(one(show));
  assert.deepEqual(made.task_due_list.filters, [
    {
      param: "assignee_id",
      initial: { var: "actor.id" },
      options: { view: "user.list", value: "id", label: "name" },
    },
    { param: "due_by", initial: { var: "request.today" } },
  ]);
  assert.deepEqual(made.task_due_list_2.params, { assignee_id: { var: "actor.id" } });
  assert.deepEqual(made.task_update_action.values.assignee_id, { var: "actor.id" });
  assert.deepEqual(made.task_create_form.fields[1], {
    input: "due_on",
    initial: { var: "request.today" },
  });
  assert.deepEqual(wrong(show), []);

  // A value of the wrong type, and the day of a service that does not say where it is.
  assert.deepEqual(
    wrong(ui.list("task.due", { params: { assignee_id: today }, columns: ["title"] })),
    ["WRONG_TYPE /params/assignee_id"],
  );
  const nowhere = structuredClone(service);
  delete nowhere.service.time_zone;
  const due = { params: { assignee_id: me, due_by: today }, columns: ["title"] };
  assert.deepEqual(wrong(ui.list("task.due", due), nowhere), ["UNKNOWN_VARIABLE /params/due_by"]);
});

test("a choice set is a component with an id of its own, and a name of the service", () => {
  const show = group([ui.choiceSet("label"), ui.choiceSet("label", { id: "again" })]);
  const made = components(one(show));
  assert.deepEqual(made.group.children, ["label_choice_set", "again"]);
  assert.deepEqual(made.label_choice_set, { type: "choice_set", choice_set: "label" });
  assert.deepEqual(made.again, made.label_choice_set);
  assert.deepEqual(wrong(show), []);
  assert.deepEqual(wrong(ui.choiceSet("labels")), ["UNKNOWN_CHOICE_SET /choice_set"]);
  const closed = structuredClone(service);
  closed.choice_sets.area = { clients: ["assistant"], managed_by_roles: ["admin"] };
  assert.equal(validateService(closed).valid, true);
  assert.deepEqual(wrong(ui.choiceSet("area"), closed), ["NOT_FOR_CLIENT /choice_set"]);
  // It has no other keys, and it is not something a row can show.
  assert.deepEqual(wrong(ui.choiceSet("label", { title: "Labels" } as object)), [
    "UNKNOWN_KEY /title",
  ]);
  assert.deepEqual(
    wrong(ui.list("project.list", { columns: ["name"], rowActions: [ui.choiceSet("label")] })),
    ["WRONG_COMPONENT /row_actions/0"],
  );
});

test("the name and the errors are texts, and a label can be several fields", () => {
  const name = { en: "Tasks", nb: "Oppgaver" };
  const write = (errors: Record<string, string | Record<string, string>>) =>
    compile(
      ui.define({
        interface: { ...about.interface, name },
        client: "web",
        languages: ["en", "nb"],
        errors,
        screens: [screen("a", { title: "A", show: text("Hi") })],
      }),
    );
  const errors = {
    TaskDone: { en: "It is done.", nb: "Den er ferdig." },
    SameStatus: "No change.",
  };
  const doc = write(errors);
  assert.deepEqual([doc.interface.name, doc.errors], [name, errors]);
  // The keys are in the order of the standard, wherever they were written.
  assert.deepEqual(Object.keys(compile(example)).slice(-3), ["enums", "errors", "screens"]);
  assert.deepEqual(validate(doc, service), { valid: true, errors: [], warnings: [] });
  const codes = (of: Record<string, string | Record<string, string>>) => {
    const result = validate(write(of), service);
    return [...result.errors, ...result.warnings].map((d) => `${d.code} ${d.path}`);
  };
  assert.deepEqual(codes({ NotDone: "No." }), ["UNKNOWN_ERROR /errors/NotDone"]);
  assert.deepEqual(codes({ TaskDone: { nb: "Nei." } }), ["MISSING_TEXT /errors/TaskDone"]);
  assert.deepEqual(codes({ TaskDone: { en: "No." } }), ["MISSING_TRANSLATION /errors/TaskDone"]);

  const choose = (label: string[]) =>
    list([
      { param: "customer_id", options: shop.options("customer.list", { value: "id", label }) },
    ]);
  const made = components(order(choose(["name", "id"])), "order").order_list_list;
  assert.deepEqual(made.filters[0].options.label, ["name", "id"]);
  const labels = (label: string[]) => found(choose(label)).map(([code, path]) => `${code} ${path}`);
  assert.deepEqual(labels(["name", "id"]), []);
  assert.deepEqual(labels(["name", "nme"]), ["UNKNOWN_FIELD /filters/0/options/label/1"]);
  assert.deepEqual(labels(["id", "id", "id", "id"]), ["SCHEMA /filters/0/options/label"]);
});

test("totals are fields of a list and a detail, and groups are rows of a detail", () => {
  const rows = [{ relation: "lines", columns: ["quantity", "count"] }];
  const sales = shop.detail("product.sales", { fields: ["name"], rows });
  assert.deepEqual(found(sales), []);
  assert.deepEqual(
    wrong(ui.list("task.summary", { columns: ["status", "tasks", "total_cost"] })),
    [],
  );
  assert.deepEqual(wrong(ui.list("project.list", { columns: ["name", "tasks.count"] })), []);
  assert.deepEqual(wrong(ui.list("project.list", { columns: ["tasks.total"] })), [
    "UNKNOWN_FIELD /columns/0/field",
  ]);
});

test("what is not a component is refused, and says where it is", () => {
  const made =
    "A component is made by ui.list, ui.detail, ui.form, ui.action, ui.choiceSet, group, text or link.";
  const refused = (show: unknown, message: string) =>
    assert.throws(() => one(show as Node), { message: `In the screen "a", ${message}` });
  refused(undefined, `show is not a component, but nothing. ${made}`);
  refused([text("One")], `show is not a component, but a list. ${made}`);
  refused(
    group([text("One"), undefined as unknown as Node]),
    `an item of children of the group is not a component, but nothing. ${made}`,
  );
  refused(
    ui.list("task.list", { columns: ["title"], rowActions: [customers as unknown as Node] }),
    `an item of rowActions of the list is not a component, but an object without a type. ${made}`,
  );
  refused(
    ui.detail("task.get", { fields: ["title"], actions: ["task.delete" as unknown as Node] }),
    `an item of actions of the detail is not a component, but string. ${made}`,
  );
  refused(
    group(text("One") as unknown as Node[]),
    "children of the group must be a list of components.",
  );
});

test("a key that a function writes itself is refused, and never lost in silence", () => {
  const refused = (show: () => Node, path: string, message: string) =>
    assert.throws(() => one(show()), { path: `/screens/a${path}`, message });
  const list = "/components/project_list_list";
  // The name of the document, alone and beside the name of the language.
  for (const more of [{}, { rowActions: [text("One")] }]) {
    refused(
      () =>
        ui.list("project.list", {
          columns: ["name"],
          row_actions: [text("Two")],
          ...more,
        } as never),
      list,
      'In the screen "a": The list of "project.list" was given the key "row_actions". Write rowActions.',
    );
  }
  refused(
    () => ui.list("project.list", { columns: ["name"], view: "task.list" } as never),
    list,
    'In the screen "a": The list of "project.list" was given the key "view". The view is the first argument of the function: leave the key out.',
  );
  refused(
    () => ui.action("task.delete", { label: "Delete", command: "task.create" } as never),
    "/components/task_delete_action",
    'In the screen "a": The action of "task.delete" was given the key "command". The command is the first argument of the function: leave the key out.',
  );
  refused(
    () => ui.detail("task.get", { fields: ["title"], type: "list" } as never),
    "/components/task_get_detail",
    'In the screen "a": The detail of "task.get" was given the key "type". The function sets it itself: leave the key out.',
  );
  refused(
    () => ui.choiceSet("label", { choice_set: "area" } as never),
    "/components/label_choice_set",
    'In the screen "a": ui.choiceSet of "label" was given the key "choice_set". The choice set is the first argument of the function: leave the key out.',
  );
  refused(
    () => text("One", { text: "Two" } as never),
    "/components/text",
    'In the screen "a": A text was given the key "text". The function sets it itself: leave the key out.',
  );
  refused(
    () => group([link("One", { screen: "a" }, { to: { screen: "b" } } as never)]),
    "/components/link",
    'In the screen "a": A link was given the key "to". The function sets it itself: leave the key out.',
  );
  refused(
    () =>
      ui.form("task.create", {
        fields: [
          {
            input: "assignee_id",
            options: ui.options("user.list", {
              value: "id",
              label: "name",
              view: "project.list",
            } as never),
          },
        ],
      }),
    "/components/task_create_form/fields/0/options",
    'In the screen "a": ui.options of "user.list" was given the key "view". The view is the first argument of the function: leave the key out.',
  );
  const input = { interface: { id: "x", name: "X", version: "1.0.0" }, client: "web" } as const;
  assert.throws(
    () =>
      compile(
        ui.define({
          ...input,
          screens: [screen("a", { title: "A", show: text("One"), root: "text" } as never)],
        }),
      ),
    {
      path: "/screens/a",
      message:
        'The screen "a" was given the key "root". Write show, with the component the screen shows.',
    },
  );
  assert.throws(
    () => compile(ui.define({ ...input, service: { id: "other" }, screens: [] } as never)),
    {
      path: "",
      message:
        'ui.define was given the key "service". The function sets it itself: leave the key out.',
    },
  );
  // A key that is left out, or is undefined, is not a key that was given.
  const fine = one(ui.list("project.list", { columns: ["name"], row_actions: undefined } as never));
  assert.deepEqual(components(fine).project_list_list, {
    type: "list",
    view: "project.list",
    columns: [{ field: "name" }],
  });
});

test("a list that is left out is passed on, so that the validator says what is missing", () => {
  const missing = (show: Node) =>
    validate(one(show), service).errors.map((e) => `${e.code} ${e.path}: ${e.message}`);
  assert.deepEqual(missing(ui.list("project.list", {} as { columns: [] })), [
    'SCHEMA /screens/a/components/project_list_list: "columns" is missing.',
  ]);
  assert.deepEqual(missing(ui.detail("task.get", {} as { fields: [] })), [
    'SCHEMA /screens/a/components/task_get_detail: "fields" is missing.',
  ]);
  assert.deepEqual(missing(ui.form("task.delete", {} as { fields: [] })), [
    'SCHEMA /screens/a/components/task_delete_form: "fields" is missing.',
  ]);
  assert.deepEqual(
    missing(ui.detail("task.get", { fields: ["title"], rows: "lines" as unknown as [] })).map(
      (line) => line.split(":")[0],
    ),
    ["SCHEMA /screens/a/components/task_get_detail/rows"],
  );
});
