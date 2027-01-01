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
  commands: Record<string, { input: string; output: string }>;
  enums: Record<string, string>;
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
  /** The value the filter starts with: `param(...)` or `fixed(...)`. There is no row to read. */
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
    columns: Shown<Relations[Name]>[];
    /** The text when there are no rows. */
    empty?: Text;
  };
}[keyof Relations & string];

export interface ListInput<S extends ServiceNames, V extends ViewName<S>> {
  id?: string;
  /** The fields to show, in order. */
  columns: Shown<S["views"][V]["fields"]>[];
  /** Values for params of the view. Every param the view needs must have one. */
  params?: Values<S["views"][V]["params"]>;
  /**
   * Params of the view that the user may set: a name, or a name with `label`, `initial` and
   * `options`. A param the view needs can be a filter when it has `initial`.
   */
  filters?: (S["views"][V]["params"] | Filter<S["views"][V]["params"]>)[];
  /** The order to ask for. A name alone is ascending. */
  sort?: (S["views"][V]["sort"] | { field: S["views"][V]["sort"]; dir: "asc" | "desc" })[];
  layout?: "table" | "cards";
  density?: "normal" | "compact";
  /** Where a row leads. Its params can read the row with `field`. */
  open?: Go;
  /** Forms, actions and links shown with each row. They can read the row with `field`. */
  rowActions?: Node[];
  /** The text when there are no rows. */
  empty?: Text;
}

export interface DetailInput<S extends ServiceNames, V extends ViewName<S>> {
  id?: string;
  /** The fields to show, in order. */
  fields: Shown<S["views"][V]["fields"]>[];
  /** Values for params of the view. Every param the view needs must have one. */
  params?: Values<S["views"][V]["params"]>;
  /**
   * Tables of the rows that the view brings along with the row. They are only shown: a table with
   * pages, filters or actions is a `list` with a view of its own.
   */
  rows?: Rows<S["views"][V]["relations"]>[];
  /** Forms, actions and links shown with the row. They can read the row with `field`. */
  actions?: Node[];
  /** The text when there is no row. */
  missing?: Text;
}

/** Rows of a view to choose from, in a form field or a filter. Made by `ui.options`. */
export interface Options {
  view: string;
  params?: Record<string, Value | undefined>;
  value: string;
  label: string;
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
  fields: (S["commands"][C]["input"] | FormField<S["commands"][C]["input"]>)[];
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
  interface: { id: string; name: string; version: string; description?: string };
  /** The client of the service that this interface is. */
  client: S["clients"];
  /** The languages of the texts. The first is the one every text has. Default: `["en"]`. */
  languages?: string[];
  /** The first screen. Default: the first in `screens`. */
  start?: string;
  /** The menu. Only screens without params can be in it. */
  navigation?: { screen: string; label: Text; icon?: Icon }[];
  /** Labels for the values of enums. */
  enums?: { [E in keyof S["enums"]]?: { [V in S["enums"][E]]?: Text } };
  screens: Screen[];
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
      /** The field that is shown. */
      label: S["views"][V]["fields"];
      params?: Values<S["views"][V]["params"]>;
    },
  ): Options;
}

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
    define: (input) => ({ ...input, service: { id: service.id, version: service.version } }),
    list: (view, { columns, rowActions, sort, ...rest }) => ({
      type: "list",
      view,
      ...rest,
      columns: shown(columns),
      sort: sort && each(sort, (s) => (typeof s === "string" ? { field: s, dir: "asc" } : s)),
      // The name of the document follows along when it was written instead, and is not lost.
      ...(rowActions === undefined ? {} : { row_actions: rowActions }),
    }),
    detail: (view, input) => ({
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
    }),
    form: (command, input) => ({
      type: "form",
      command,
      ...input,
      fields: each(input.fields, (f) => (typeof f === "string" ? { input: f } : f)),
    }),
    action: (command, input) => ({ type: "action", command, ...input }),
    options: (view, input) => ({ view, ...input }),
  };
}

/** Components under each other, beside each other, or as tabs. A tab is a group with a title. */
export const group = (
  children: Node[],
  options: { id?: string; title?: Text; layout?: "stack" | "columns" | "tabs" } = {},
): Node => ({ type: "group", ...options, children });

/** A text. */
export const text = (
  value: Text,
  options: { id?: string; tone?: "normal" | "muted" | "warning" } = {},
): Node => ({ type: "text", text: value, ...options });

/** A way to another screen, as something to press. */
export const link = (label: Text, to: Go, options: { id?: string; icon?: Icon } = {}): Node => ({
  type: "link",
  label,
  ...options,
  to,
});

/** A screen. Its name is in its address, and in every way that leads to it. */
export const screen = (name: string, input: ScreenInput): Screen => ({ name, ...input });

const CHILDREN = ["children", "row_actions", "actions"];
// What the keys of CHILDREN are called where they are written.
const WRITTEN: Record<string, string> = { row_actions: "rowActions" };

/** `task.setStatus` and `form` give `task_set_status_form`. */
function idOf(node: Node): string {
  const from = (node.view ?? node.command ?? node.type) as string;
  const words = String(from)
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
  const base = words.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "component";
  return node.view || node.command ? `${base}_${node.type}` : base;
}

/**
 * Turns an interface into a vard-ui/1 document. The same input always gives the same document.
 * It does not check the document: give it to `validate` of vard-ui-format, with the service.
 */
export function compile(input: Interface): InterfaceDocument {
  const screens: Record<string, unknown> = {};
  for (const s of input.screens) {
    if (Object.hasOwn(screens, s.name)) throw new Error(`There are two screens named "${s.name}".`);
    const components: Record<string, unknown> = {};
    // The ids that are chosen are taken first, so that a made one never takes a chosen one.
    const chosen = new Set<string>();
    const collect = (node: Node, where = "show"): void => {
      if (typeof node !== "object" || node === null || typeof node.type !== "string") {
        const found = Array.isArray(node)
          ? "a list"
          : typeof node === "object" && node !== null
            ? "an object without a type"
            : String(node === undefined ? "nothing" : typeof node);
        throw new Error(
          `In the screen "${s.name}", ${where} is not a component, but ${found}. ` +
            "A component is made by ui.list, ui.detail, ui.form, ui.action, group, text or link.",
        );
      }
      if (node.id !== undefined) {
        if (chosen.has(node.id)) {
          throw new Error(`The screen "${s.name}" has two components with the id "${node.id}".`);
        }
        chosen.add(node.id);
      }
      for (const key of CHILDREN) {
        if (node[key] === undefined) continue;
        const inside = `${WRITTEN[key] ?? key} of the ${node.type}`;
        if (!Array.isArray(node[key])) {
          throw new Error(`In the screen "${s.name}", ${inside} must be a list of components.`);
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
      const out: Record<string, unknown> = {};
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
  ];
  const sorted = Object.entries(doc)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  return JSON.parse(JSON.stringify(Object.fromEntries(sorted)));
}
