// vard-ui-spec: write a vard-ui/1 interface in TypeScript.
//
// A screen is written as a tree, and `compile` turns it into the flat list of components with ids
// that the format has. `interfaceFor<Service>(service)` takes the names of one service, written by
// `vard-ui types`, and the editor then knows every view, field, param, input and enum value.
// Whatever the types let through, the validator of vard-ui/1 checks against the service itself.
import type { After, Emphasis, Go, Icon, InterfaceDocument, Text, Value } from "vard-ui-format";

export { serviceTypes } from "./types.ts";
export type { After, Emphasis, Go, Icon, InterfaceDocument, Text, Value };

/** A param of the screen. */
export const param = (name: string): Value => ({ param: name });
/** A field of the row: in `open` and `rowActions` of a list, and in `actions` of a detail. */
export const field = (path: string): Value => ({ field: path });
/** A field of the output of the command, in the params of `after`. */
export const output = (name: string): Value => ({ output: name });
/** A fixed value. */
export const fixed = (value: unknown): Value => ({ value });
/** Who is signed in: the id of the `User`, a `uuid`. It is `null` for a caller who is not. */
export const me: Value = { var: "actor.id" };
/** The day, a `date`, in the `time_zone` of the service. The service must have one. */
export const today: Value = { var: "request.today" };

/** The names of one service. `vard-ui types` writes this type for a vard/1 document. */
export interface ServiceNames {
  clients: string;
  views: Record<
    string,
    {
      params: string;
      fields: string;
      sort: string;
      /** For each include of a relation to many rows, by name: the fields of one of its rows. */
      relations: Record<string, string>;
    }
  >;
  /** `errors` are the codes of its own that the command declares. */
  commands: Record<string, { input: string; output: string; errors: string }>;
  enums: Record<string, string>;
  choice_sets: string;
}

/** A component, with the components inside it. */
export interface Node {
  /** The id of the component in the document. Made from what it is when left out. */
  readonly id?: string;
  readonly type: string;
  readonly [key: string]: unknown;
}

type ViewName<S extends ServiceNames> = keyof S["views"] & string;
type CommandName<S extends ServiceNames> = keyof S["commands"] & string;
type Values<Name extends string> = { [N in Name]?: Value };
/** A field, or a field with its label. */
export type Shown<Field extends string = string> = Field | { field: Field; label?: Text };

/** A param of the view that the user may set, with more than its name. It is written as a form field is. */
export interface Filter<Param extends string = string> {
  param: Param;
  /** Without it, the label is made from the name. */
  label?: Text;
  /** A text that explains the filter. */
  help?: Text;
  /**
   * The value the filter starts with: `param(...)`, `me`, `today` or `fixed(...)`. There is no row to
   * read. Without it, a list whose view needs the param waits until the user gives a value.
   */
  initial?: Value;
  /** Rows to choose from, instead of typing a value. */
  options?: Options;
}

/**
 * A table of the rows that the view of a detail brings along, through an include of a relation
 * to many rows. `Relations` has the fields of one row of each relation, by the name of the relation.
 */
export type Rows<Relations extends Record<string, string> = Record<string, string>> = {
  [Name in keyof Relations & string]: {
    /** An include of the view that is a relation to many rows. */
    relation: Name;
    /** A text above the rows. */
    title?: Text;
    /** The fields of the related rows to show, in order. */
    columns: readonly Shown<Relations[Name]>[];
    /** The text when there are no rows. */
    empty?: Text;
  };
}[keyof Relations & string];

export interface ListInput<S extends ServiceNames, V extends ViewName<S>> {
  id?: string;
  /** A heading above the list and its filters. */
  title?: Text;
  /** The fields to show, in order. */
  columns: readonly Shown<S["views"][V]["fields"]>[];
  /** Values for params of the view. Every param the view needs must be here or in `filters`. */
  params?: Values<S["views"][V]["params"]>;
  /**
   * Params of the view that the user may set: a name, or a name with `label`, `help`, `initial`
   * and `options`. The list waits while one that the view needs has no value.
   */
  filters?: readonly (S["views"][V]["params"] | Filter<S["views"][V]["params"]>)[];
  /** The order to ask for. A name alone is ascending. */
  sort?: readonly (S["views"][V]["sort"] | { field: S["views"][V]["sort"]; dir: "asc" | "desc" })[];
  layout?: "table" | "cards";
  density?: "normal" | "compact";
  /** Where a row leads. Its params can read the row with `field`. */
  open?: Go;
  /** Forms, actions and links shown with each row. They can read the row with `field`. */
  rowActions?: readonly Node[];
  /** The text when there are no rows. */
  empty?: Text;
}

export interface DetailInput<S extends ServiceNames, V extends ViewName<S>> {
  id?: string;
  /** A heading above the fields. */
  title?: Text;
  /** The fields to show, in order. */
  fields: readonly Shown<S["views"][V]["fields"]>[];
  /** Values for params of the view. Every param the view needs must have one. */
  params?: Values<S["views"][V]["params"]>;
  /**
   * Tables of the rows that the view brings along with the row. They are only shown: a table with
   * pages, filters or actions is a `list` with a view of its own.
   */
  rows?: readonly Rows<S["views"][V]["relations"]>[];
  /** Forms, actions and links shown with the row. They can read the row with `field`. */
  actions?: readonly Node[];
  /** The text when there is no row. */
  missing?: Text;
}

/** Rows of a view to choose from, in a form field or a filter. Made by `ui.options`. */
export interface Options {
  view: string;
  params?: Record<string, Value | undefined>;
  value: string;
  label: string | readonly string[];
}

export interface FormField<Input extends string = string> {
  input: Input;
  label?: Text;
  /** A text that explains the field. */
  help?: Text;
  /** The value the field starts with. */
  initial?: Value;
  /** Rows to choose from, instead of typing a value. */
  options?: Options;
}

export interface FormInput<S extends ServiceNames, C extends CommandName<S>> {
  id?: string;
  title?: Text;
  /** The inputs the user fills in, in order. Types and limits come from the command. */
  fields: readonly (S["commands"][C]["input"] | FormField<S["commands"][C]["input"]>)[];
  /** Values for the inputs the user does not fill in. */
  values?: Values<S["commands"][C]["input"]>;
  /** The text of the button. */
  submit?: Text;
  /** A text the user must agree to before the command runs. */
  confirm?: Text;
  emphasis?: Emphasis;
  /** What follows when the command went well. Default: "stay". */
  after?: After;
}

export interface ActionInput<S extends ServiceNames, C extends CommandName<S>> {
  id?: string;
  /** The text of the button. */
  label: Text;
  icon?: Icon;
  /** Values for the inputs. Every input the command needs must have one. */
  values?: Values<S["commands"][C]["input"]>;
  /** A text the user must agree to before the command runs. */
  confirm?: Text;
  emphasis?: Emphasis;
  /** What follows when the command went well. Default: "stay". */
  after?: After;
}

export interface ScreenInput {
  title: Text;
  /**
   * The values the screen is opened with, and their types: `{ project_id: "uuid" }`. A type is
   * `uuid`, `string`, `int`, `bool`, `date`, `timestamp`, `email` or an enum of the service.
   */
  params?: Record<string, string>;
  /** The component the screen shows. Use `group` for more than one. */
  show: Node;
}

export interface Screen extends ScreenInput {
  readonly name: string;
}

export interface InterfaceInput<S extends ServiceNames = ServiceNames> {
  interface: { id: string; name: Text; version: string; description?: string };
  /** The client of the service that this interface is. */
  client: S["clients"];
  /** The languages of the texts. The first is the one every text has. Default: `["en"]`. */
  languages?: readonly string[];
  /** The first screen. Default: the first in `screens`. */
  start?: string;
  /** The menu. Only screens without params can be in it. */
  navigation?: readonly { screen: string; label: Text; icon?: Icon }[];
  /** Labels for the values of enums. */
  enums?: { [E in keyof S["enums"]]?: { [V in S["enums"][E]]?: Text } };
  /** What the user reads when a command stops with one of the codes it declares. */
  errors?: { [C in S["commands"][CommandName<S>]["errors"]]?: Text };
  screens: readonly Screen[];
}

/** What `define` gives, and `compile` takes. */
export interface Interface extends InterfaceInput {
  readonly service: { id: string; version: string };
}

export interface Builders<S extends ServiceNames> {
  /** The interface. Export it as the default of the file. */
  define(input: InterfaceInput<S>): Interface;
  /** The rows of a view, as a table or as cards. */
  list<V extends ViewName<S>>(view: V, input: ListInput<S, V>): Node;
  /** The first row of a view, with a label for each field. */
  detail<V extends ViewName<S>>(view: V, input: DetailInput<S, V>): Node;
  /** A command with fields the user fills in. */
  form<C extends CommandName<S>>(command: C, input: FormInput<S, C>): Node;
  /** A command as one button. */
  action<C extends CommandName<S>>(command: C, input: ActionInput<S, C>): Node;
  /** Rows of a view to choose from, for `options` of a form field or a filter. */
  options<V extends ViewName<S>>(
    view: V,
    input: {
      /** The field that is sent. It must have the type of the input, or of the param of a filter. */
      value: S["views"][V]["fields"];
      /** The field that is shown, or two or three of them, shown after each other. */
      label: S["views"][V]["fields"] | readonly S["views"][V]["fields"][];
      params?: Values<S["views"][V]["params"]>;
    },
  ): Options;
  /** The options of a choice set, which the user can add to, change, archive and bring back. */
  choiceSet(name: S["choice_sets"], options?: { id?: string }): Node;
}

// A key that the function writes itself, given once more in its input: `row_actions` beside
// `rowActions`, or a `view` beside the view. One of the two would be lost, and nothing would say
// so. It is remembered here, outside the document, and `compile` refuses it where it stands.
const MISWRITTEN = Symbol.for("vard-ui-spec.miswritten");
const INSTEAD: Record<string, string> = {
  row_actions: "Write rowActions.",
  view: "The view is the first argument of the function: leave the key out.",
  command: "The command is the first argument of the function: leave the key out.",
  choice_set: "The choice set is the first argument of the function: leave the key out.",
};
function made<Out extends object>(
  out: Out,
  what: string,
  input: unknown,
  own: Record<string, unknown>,
): Out {
  if (typeof input !== "object" || input === null) return out;
  const given = input as Record<string, unknown>;
  const found = Object.keys(own).filter((key) => given[key] !== undefined);
  if (found.length === 0) return out;
  // What the function was called with names the component where it is refused.
  Object.assign(out, own);
  const told = found.map(
    (key) =>
      `${what} was given the key "${key}". ${INSTEAD[key] ?? "The function sets it itself: leave the key out."}`,
  );
  return Object.defineProperty(out, MISWRITTEN, { value: told.join(" "), enumerable: true });
}
const miswritten = (value: unknown): string | undefined =>
  typeof value === "object" && value !== null
    ? (value as { [MISWRITTEN]?: string })[MISWRITTEN]
    : undefined;

/** An error of `compile`, with the place in the document that it is about. */
const refuse = (path: string, message: string): Error =>
  Object.assign(new Error(message), { path });
const pointer = (...keys: string[]) =>
  keys.map((key) => `/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`).join("");

// The editor stops a list that is missing or is something else. Without the editor it is passed
// on as it is, so that the validator says what is wrong with it.
const each = <Item, Out>(list: readonly Item[], write: (item: Item) => Out): Out[] =>
  Array.isArray(list) ? list.map(write) : (list as never);
const shown = (list: readonly Shown[]) =>
  each(list, (item) => (typeof item === "string" ? { field: item } : item));

/**
 * The functions for writing an interface for one service. Give the type and the value that
 * `vard-ui types` wrote: `interfaceFor<Service>(service)`.
 */
export function interfaceFor<S extends ServiceNames = ServiceNames>(service: {
  id: string;
  version: string;
}): Builders<S> {
  return {
    define: (input) =>
      made(
        { ...input, service: { id: service.id, version: service.version } },
        "ui.define",
        input,
        { service: { id: service.id, version: service.version } },
      ),
    list: (view, input) => {
      const { columns, rowActions, sort, ...rest } = input;
      const node = {
        type: "list",
        view,
        ...rest,
        columns: shown(columns),
        sort: sort && each(sort, (s) => (typeof s === "string" ? { field: s, dir: "asc" } : s)),
        ...(rowActions === undefined ? {} : { row_actions: rowActions }),
      };
      return made(node, `The list of "${view}"`, input, {
        type: "list",
        view,
        row_actions: rowActions,
      });
    },
    detail: (view, input) =>
      made(
        {
          type: "detail",
          view,
          ...input,
          fields: shown(input.fields),
          rows:
            input.rows &&
            each(input.rows, (rows) =>
              typeof rows === "object" && rows !== null
                ? { ...rows, columns: shown(rows.columns) }
                : rows,
            ),
        },
        `The detail of "${view}"`,
        input,
        { type: "detail", view },
      ),
    form: (command, input) =>
      made(
        {
          type: "form",
          command,
          ...input,
          fields: each(input.fields, (f) => (typeof f === "string" ? { input: f } : f)),
        },
        `The form of "${command}"`,
        input,
        { type: "form", command },
      ),
    action: (command, input) =>
      made({ type: "action", command, ...input }, `The action of "${command}"`, input, {
        type: "action",
        command,
      }),
    options: (view, input) => made({ view, ...input }, `ui.options of "${view}"`, input, { view }),
    choiceSet: (name, options = {}) =>
      made(
        { type: "choice_set", choice_set: name, ...options },
        `ui.choiceSet of "${name}"`,
        options,
        { type: "choice_set", choice_set: name },
      ),
  };
}

/** Components under each other, beside each other, or as tabs. A tab is a group with a title. */
export const group = (
  children: readonly Node[],
  options: { id?: string; title?: Text; layout?: "stack" | "columns" | "tabs" } = {},
): Node =>
  made({ type: "group", ...options, children }, "A group", options, { type: "group", children });

/** A text. */
export const text = (
  value: Text,
  options: { id?: string; tone?: "normal" | "muted" | "warning" } = {},
): Node =>
  made({ type: "text", text: value, ...options }, "A text", options, { type: "text", text: value });

/** A way to another screen, as something to press. */
export const link = (label: Text, to: Go, options: { id?: string; icon?: Icon } = {}): Node =>
  made({ type: "link", label, ...options, to }, "A link", options, { type: "link", label, to });

/** A screen. Its name is in its address, and in every way that leads to it. */
export const screen = (name: string, input: ScreenInput): Screen =>
  made({ name, ...input }, "The screen", input, { name });

const CHILDREN = ["children", "row_actions", "actions"];
// What the keys of CHILDREN are called where they are written.
const WRITTEN: Record<string, string> = { row_actions: "rowActions" };

/** `task.setStatus` and `form` give `task_set_status_form`. */
function idOf(node: Node): string {
  const from = (node.view ?? node.command ?? node.choice_set ?? node.type) as string;
  const words = String(from)
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
  const base = words.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "component";
  return node.view || node.command || node.choice_set ? `${base}_${node.type}` : base;
}

// An object for keys that the writer chose. It has no prototype, so that "__proto__" is a key as
// any other: it is then in the document, where the validator says what is wrong with it.
const keyed = (): Record<string, unknown> => Object.create(null);

/**
 * Turns an interface into a vard-ui/1 document. The same input always gives the same document.
 * It does not check the document: give it to `validate` of vard-ui-format, with the service.
 */
export function compile(input: Interface): InterfaceDocument {
  const screens = keyed();
  if (miswritten(input)) throw refuse("", miswritten(input)!);
  for (const s of input.screens) {
    const at = pointer("screens", String(s.name));
    if (Object.hasOwn(screens, s.name)) {
      throw refuse(at, `There are two screens named "${s.name}".`);
    }
    if (miswritten(s)) throw refuse(at, `In the screen "${s.name}": ${miswritten(s)}`);
    // What `show` becomes in the document. Written here, it would be lost.
    for (const key of ["root", "components"]) {
      if ((s as unknown as Record<string, unknown>)[key] === undefined) continue;
      throw refuse(
        at,
        `The screen "${s.name}" was given the key "${key}". Write show, with the component the screen shows.`,
      );
    }
    const components = keyed();
    // The ids that are chosen are taken first, so that a made one never takes a chosen one.
    const chosen = new Set<string>();
    const collect = (node: Node, where = "show"): void => {
      if (typeof node !== "object" || node === null || typeof node.type !== "string") {
        const found = Array.isArray(node)
          ? "a list"
          : typeof node === "object" && node !== null
            ? "an object without a type"
            : String(node === undefined ? "nothing" : typeof node);
        throw refuse(
          at,
          `In the screen "${s.name}", ${where} is not a component, but ${found}. ` +
            "A component is made by ui.list, ui.detail, ui.form, ui.action, ui.choiceSet, group, text or link.",
        );
      }
      if (node.id !== undefined) {
        if (chosen.has(node.id)) {
          throw refuse(
            `${at}${pointer("components", String(node.id))}`,
            `The screen "${s.name}" has two components with the id "${node.id}".`,
          );
        }
        chosen.add(node.id);
      }
      for (const key of CHILDREN) {
        if (node[key] === undefined) continue;
        const inside = `${WRITTEN[key] ?? key} of the ${node.type}`;
        if (!Array.isArray(node[key])) {
          throw refuse(at, `In the screen "${s.name}", ${inside} must be a list of components.`);
        }
        for (const child of node[key] as Node[]) collect(child, `an item of ${inside}`);
      }
    };
    collect(s.show);
    const add = (node: Node): string => {
      let id = node.id ?? idOf(node);
      if (node.id === undefined) {
        for (let n = 2; chosen.has(id) || Object.hasOwn(components, id); n++)
          id = `${idOf(node)}_${n}`;
      }
      const here = `${at}${pointer("components", id)}`;
      if (miswritten(node)) throw refuse(here, `In the screen "${s.name}": ${miswritten(node)}`);
      // The options of a form field and of a filter are made by a function too.
      for (const key of ["fields", "filters"]) {
        const items = Array.isArray(node[key]) ? (node[key] as { options?: unknown }[]) : [];
        for (const [index, item] of items.entries()) {
          const told = miswritten(item?.options);
          if (told) {
            throw refuse(
              `${here}${pointer(key, String(index), "options")}`,
              `In the screen "${s.name}": ${told}`,
            );
          }
        }
      }
      const out = keyed();
      components[id] = out;
      for (const [key, value] of Object.entries(node)) {
        if (key === "id" || value === undefined) continue;
        out[key] = CHILDREN.includes(key) ? (value as Node[]).map(add) : value;
      }
      return id;
    };
    const root = add(s.show);
    const params = Object.entries(s.params ?? {}).map(([name, type]) => [name, { type }]);
    const { name: _name, show: _show, params: _params, ...rest } = s;
    screens[s.name] = {
      ...rest,
      ...(params.length ? { params: Object.fromEntries(params) } : {}),
      root,
      components,
    };
  }
  const { screens: _screens, service, languages, start, ...rest } = input;
  const doc = {
    format: "vard-ui/1",
    ...rest,
    service,
    languages: languages ?? ["en"],
    start: start ?? input.screens[0]?.name,
    screens,
  };
  // The keys in the order the standard lists them. Unknown ones follow, for the validator to reject.
  const order = [
    "format",
    "interface",
    "service",
    "client",
    "languages",
    "start",
    "navigation",
    "enums",
    "errors",
  ];
  const sorted = Object.entries(doc)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  return JSON.parse(JSON.stringify(Object.fromEntries(sorted)));
}
