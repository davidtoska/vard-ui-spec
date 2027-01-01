#!/usr/bin/env node
// The vard-ui command: an interface written in TypeScript in, a vard-ui/1 document out.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { validate as validateService } from "vard-format";
import { type Diagnostic, validate } from "vard-ui-format";
import { compile } from "./index.ts";
import { serviceTypes } from "./types.ts";

const USAGE = `vard-ui: write a vard-ui/1 interface in TypeScript

  vard-ui types <vard.json> --out <service.ts> [--client <name>] [--check]
      Writes the names of the service, for the editor: interfaceFor<Service>(service).
  vard-ui build <interface.vard-ui.ts> --service <vard.json> --out <vard-ui.json> [--check] [--json]
      Compiles the interface, checks it against the service, and writes the document.
      It does not check the types of the TypeScript file. The editor and tsc do.
  vard-ui check <vard-ui.json> --service <vard.json> [--json]
      Checks a document against the service.

  --service <file>  The vard/1 document of the service.
  --out <file>      The file to write.
  --client <name>   Only the views and commands that this client may use. Without it: all.
  --check           Writes nothing, and fails if the file is not up to date.
  --json            Prints the result on stdout as JSON: { valid, errors, warnings }.
  -h, --help        Prints this text.

What is wrong is printed as a code, a path and a message. The path leads into the document:
/screens/<screen>/components/<id of the component>/<key>/<index>.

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
  if (action === "build" && !values.out) throw new Usage("build needs --out.");
  const service = readJson(values.service);
  let doc: unknown;
  if (action === "check") doc = readJson(file);
  else {
    let loaded: any;
    try {
      loaded = await import(pathToFileURL(resolve(file)).href);
    } catch (err: any) {
      throw new Usage(`Cannot load ${file}: ${err.message}`);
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
      const error = { severity: "error", code: "NOT_COMPILED", path: "", message: err.message };
      if (values.json)
        console.log(JSON.stringify({ valid: false, errors: [error], warnings: [] }, null, 2));
      else console.error(err.message);
      return 1;
    }
  }
  const result = validate(doc, service);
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
  return write(values.out!, `${JSON.stringify(doc, null, 2)}\n`, values.check === true);
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (err: any) {
  if (!(err instanceof Usage) && err.code?.startsWith?.("ERR_PARSE_ARGS") !== true) throw err;
  console.error(err instanceof Usage ? err.message : `${err.message}\n\n${USAGE}`);
  process.exitCode = 2;
}
