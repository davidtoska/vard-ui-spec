#!/usr/bin/env node
// The vard-ui command: an interface written in TypeScript in, a vard-ui/1 document out.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { validate as validateService } from "vard-format";
import { type Diagnostic, validate } from "vard-ui-format";
import { compile } from "./index.ts";
import { serviceTypes } from "./types.ts";

const USAGE = `vard-ui: write a vard-ui/1 interface in TypeScript

  vard-ui types <vard.json> --out <service.ts> [--client <name>] [--check]
      Writes the names of the service, for the editor: interfaceFor<Service>(service).
  vard-ui build <interface.vard-ui.ts> --service <vard.json> [--out <vard-ui.json>] [--check] [--json]
      Compiles the interface, checks it against the service, and writes the document.
      Without --out it only checks the interface, and writes nothing.
      It does not check the types of the TypeScript file. The editor and tsc do.
  vard-ui check <vard-ui.json> --service <vard.json> [--json]
      Checks a document against the service.

  --service <file>  The vard/1 document of the service.
  --out <file>      The file to write. Only build can be without it.
  --client <name>   Only what this client may use: views, commands, choice sets. Without it: all.
  --check           Writes nothing, and fails if the file of --out is not up to date. Needs --out.
  --json            Prints the result on stdout as JSON: { valid, errors, warnings }.
  -h, --help        Prints this text.

What is wrong is printed as a code, a path and a message. The path leads into the document:
/screens/<screen>/components/<id of the component>/<key>/<index>.
build names a key as the language writes it, and check as the document has it.

Exit codes: 0 = fine, 1 = not valid or not up to date, 2 = wrong use or a file that cannot be read.
`;

// The options each command takes. Another one is wrong use, and not something to pass by.
const OPTIONS: Record<string, string[]> = {
  types: ["out", "client", "check"],
  build: ["service", "out", "check", "json"],
  check: ["service", "json"],
};

class Usage extends Error {}

const print = (d: Diagnostic) =>
  console.error(
    `${d.severity === "warning" ? "warning: " : ""}${d.code} ${d.path || "/"}\n  ${d.message}`,
  );

/** The first place in the stack that is in a file of the writer: not this package, not Node.js. */
function placeOf(err: unknown): string | undefined {
  const own = dirname(fileURLToPath(import.meta.url)) + sep;
  const stack = err instanceof Error && typeof err.stack === "string" ? err.stack : "";
  for (const line of stack.split("\n")) {
    // A path can have a parenthesis of its own, so the place is the numbers the line ends with.
    const found = /(file:\/\/\S+?):(\d+)(?::(\d+))?\)?$/.exec(line.trim());
    if (!found) continue;
    let file: string;
    try {
      file = fileURLToPath(found[1]!);
    } catch {
      continue;
    }
    if (file.startsWith(own) || file.includes(`${sep}node_modules${sep}`)) continue;
    return `${file}:${found[2]}${found[3] ? `:${found[3]}` : ""}`;
  }
  return undefined;
}

// The validator speaks the format, and the writer of an interface wrote the language. These are
// the keys of the format that the language writes in another way, for each place they can stand:
// another name, or nothing when a function sets the key itself.
const COMPONENT: Record<string, Record<string, string | null>> = {
  list: { type: null, view: null, row_actions: "rowActions" },
  detail: { type: null, view: null },
  form: { type: null, command: null },
  action: { type: null, command: null },
  group: { type: null, children: null },
  text: { type: null, text: null },
  link: { type: null, label: null, to: null },
  choice_set: { type: null, choice_set: null },
};
const ELSEWHERE: [RegExp, Record<string, string | null>][] = [
  [/^\/[^/]+$/, { format: null, service: null }],
  [/^\/screens\/[^/]+\/[^/]+$/, { root: "show", components: null }],
  [/\/options\/[^/]+$/, { view: null }],
];
const IN_COMPONENT = /^\/screens\/([^/]+)\/components\/([^/]+)\/[^/]+$/;
const unescaped = (key: string) => key.replaceAll("~1", "/").replaceAll("~0", "~");

/** What an object of the document has under a key: never what every object in JavaScript has. */
const own = (object: any, key: string): any =>
  typeof object === "object" && object !== null && Object.hasOwn(object, key)
    ? object[key]
    : undefined;

/** How the language writes the keys of the format at this path. */
function written(doc: any, path: string): Record<string, string | null> | undefined {
  const inside = IN_COMPONENT.exec(path);
  if (inside) {
    const screen = own(doc?.screens, unescaped(inside[1]!));
    const type = own(own(screen?.components, unescaped(inside[2]!)), "type");
    // Every component can be given an id, which the document has as its key.
    return Object.hasOwn(COMPONENT, type) ? { id: "id", ...COMPONENT[type] } : undefined;
  }
  return ELSEWHERE.find(([place]) => place.test(path))?.[1];
}

const KEYS = /^"(.*)" is not part of the format here\. Use: (.*?)\.(?: Did you mean "(.*)"\?)?$/s;
const ONE_SOURCE = "A value comes from exactly one of: ";
// The two variables, as the document has them.
const VARIABLES = /Use one of: actor\.id, request\.today\..*$/s;
const BAD_NAME = /^"(.*)" is not a valid name here\./s;
// The places of a screen that point at a component by its id.
const POINTS =
  /^\/screens\/[^/]+\/(?:root|components\/[^/]+\/(?:children|row_actions|actions)\/\d+)$/;

/**
 * What the validator found, as build tells it: with the keys as the language writes them, and
 * one error for one mistake. Only the messages change, and errors that say the same twice go.
 */
function spoken(found: Diagnostic[], doc: any): Diagnostic[] {
  const out: Diagnostic[] = [];
  for (const d of found) {
    let message = d.message;
    const keys = d.code === "UNKNOWN_KEY" ? KEYS.exec(message) : null;
    const names = keys && written(doc, d.path);
    if (keys && names) {
      const name = (key: string) => (Object.hasOwn(names, key) ? names[key] : key);
      const use = [
        ...(names.id ? ["id"] : []),
        ...keys[2]!.split(", ").map(name).filter(Boolean),
      ].join(", ");
      const close = keys[3] === undefined ? null : name(keys[3]);
      // A component written by hand can hold a key of the language, where the document has
      // another. Then the keys of the document are the ones to tell.
      if (!use.split(", ").includes(keys[1]!))
        message = `"${keys[1]}" cannot be written here. Use: ${use}.${close ? ` Did you mean "${close}"?` : ""}`;
    }
    if (d.code === "SCHEMA" && message.startsWith(ONE_SOURCE)) {
      message =
        "A value is written with param(...), field(...), output(...), me, today or fixed(...), and fixed(...) needs a value.";
    }
    if (d.code === "UNKNOWN_VARIABLE") {
      message = message.replace(VARIABLES, "Write me for who is signed in, or today for the day.");
    }
    // compile leaves start out when there is no screen to start with. /screens says that.
    if (d.code === "SCHEMA" && d.path === "" && message === '"start" is missing.') {
      if (found.some((other) => other.path === "/screens")) continue;
    }
    // An id that is not a name is wrong where it is given, and again where a parent points at it.
    const bad = d.code === "SCHEMA" ? BAD_NAME.exec(message) : null;
    if (bad && POINTS.test(d.path)) {
      const screen = /^\/screens\/[^/]+/.exec(d.path)?.[0];
      const id = bad[1]!.replaceAll("~", "~0").replaceAll("/", "~1");
      if (screen && found.some((other) => other.path === `${screen}/components/${id}`)) continue;
    }
    if (bad && /\/components\/[^/]+$/.test(d.path)) {
      message = message.replace("is not a valid name here.", "is not a valid id of a component.");
    }
    out.push(message === d.message ? d : { ...d, message });
  }
  return out;
}

function readJson(path: string): any {
  try {
    return JSON.parse(readFileSync(resolve(path), "utf8"));
  } catch (err: any) {
    throw new Usage(`Cannot read ${path}: ${err.message}`);
  }
}

/** Writes the file, or with --check says whether it is up to date. */
function write(path: string, text: string, check: boolean): number {
  const out = resolve(path);
  if (check) {
    if (existsSync(out) && readFileSync(out, "utf8").replaceAll("\r\n", "\n") === text) return 0;
    console.error(`not up to date: ${path}`);
    return 1;
  }
  writeFileSync(out, text);
  console.error(`Wrote ${path}`);
  return 0;
}

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      service: { type: "string" },
      out: { type: "string" },
      client: { type: "string" },
      check: { type: "boolean" },
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return 0;
  }
  const [action, file] = positionals;
  if (!file || positionals.length !== 2) throw new Usage(USAGE);
  if (!Object.hasOwn(OPTIONS, action!)) throw new Usage(USAGE);
  for (const option of Object.keys(values)) {
    if (!OPTIONS[action!]!.includes(option)) {
      const takes = OPTIONS[action!]!.map((name) => `--${name}`).join(", ");
      throw new Usage(`${action} does not take --${option}. It takes: ${takes}.`);
    }
  }

  if (action === "types") {
    if (!values.out) throw new Usage("types needs --out.");
    const service = readJson(file);
    const checked = validateService(service);
    if (!checked.valid) {
      for (const e of checked.errors) print(e);
      console.error(
        `\n${checked.errors.length} error(s). ${file} is not a valid vard/1 document. Nothing was written.`,
      );
      return 1;
    }
    if (values.client !== undefined && !Object.hasOwn(service.clients, values.client)) {
      const known = Object.keys(service.clients).join(", ");
      throw new Usage(`The service has no client "${values.client}". It has: ${known}.`);
    }
    return write(
      values.out,
      serviceTypes(service, { client: values.client }),
      values.check === true,
    );
  }

  if (!values.service) throw new Usage(`${action} needs --service.`);
  // --check compares with the file of --out. Without one it would be passed by.
  if (values.check && !values.out) throw new Usage("build --check needs --out.");
  const service = readJson(values.service);
  let doc: unknown;
  if (action === "check") doc = readJson(file);
  else {
    let loaded: any;
    try {
      loaded = await import(pathToFileURL(resolve(file)).href);
    } catch (err: any) {
      // The message alone does not say where in the file it is.
      const place = placeOf(err);
      throw new Usage(`Cannot load ${file}: ${err.message}${place ? `\nat ${place}` : ""}`);
    }
    if (!loaded.default?.screens) {
      throw new Usage(
        `${file} must have the interface as its default export: export default ui.define({ ... })`,
      );
    }
    try {
      doc = compile(loaded.default);
    } catch (err: any) {
      // Two screens or two components with one name cannot be written as a document, so the
      // validator never sees them. With --json they have the same form as what it reports.
      const error: Diagnostic = {
        severity: "error",
        code: "NOT_COMPILED",
        path: typeof err.path === "string" ? err.path : "",
        message: err.message,
      };
      if (values.json)
        console.log(JSON.stringify({ valid: false, errors: [error], warnings: [] }, null, 2));
      else {
        print(error);
        console.error("\n1 error(s). Nothing was written.");
      }
      return 1;
    }
  }
  let result = validate(doc, service);
  if (action === "build") {
    const errors = spoken(result.errors, doc);
    result = { ...result, errors, warnings: spoken(result.warnings, doc) };
  }
  if (values.json) console.log(JSON.stringify(result, null, 2));
  else for (const d of [...result.errors, ...result.warnings]) print(d);
  if (!result.valid) {
    if (!values.json) {
      const written = action === "build" ? " Nothing was written." : "";
      console.error(`\n${result.errors.length} error(s).${written}`);
    }
    return 1;
  }
  if (action === "check") return 0;
  if (!values.out) {
    console.error("Valid. Nothing was written: there is no --out.");
    return 0;
  }
  return write(values.out!, `${JSON.stringify(doc, null, 2)}\n`, values.check === true);
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (err: any) {
  if (!(err instanceof Usage) && err.code?.startsWith?.("ERR_PARSE_ARGS") !== true) throw err;
  console.error(err instanceof Usage ? err.message : `${err.message}\n\n${USAGE}`);
  process.exitCode = 2;
}
