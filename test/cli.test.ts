import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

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
  assert.equal(run("types", "vard-ui.json", "--out", "x.ts").code, 1);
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
  assert.deepEqual([plain.code, plain.err], [1, 'There are two screens named "projects".\n']);
  const result = run(...args, "--json");
  assert.equal(result.code, 1);
  assert.deepEqual(JSON.parse(result.out), {
    valid: false,
    errors: [
      {
        severity: "error",
        code: "NOT_COMPILED",
        path: "",
        message: 'There are two screens named "projects".',
      },
    ],
    warnings: [],
  });
  assert.equal(existsSync(join(dir, "twice.json")), false);
});

test("an interface that is not valid writes nothing, and says where and what instead", () => {
  const source = read("interface.vard-ui.ts").replace(
    'columns: ["name", "private"]',
    'columns: ["nam" as "name"]',
  );
  writeFileSync(join(dir, "wrong.vard-ui.ts"), source);
  const result = run("build", "wrong.vard-ui.ts", "--service", "vard.json", "--out", "wrong.json");
  assert.equal(result.code, 1);
  assert.equal(existsSync(join(dir, "wrong.json")), false);
  assert.equal(
    result.err,
    'UNKNOWN_FIELD /screens/projects/components/project_list_list/columns/0/field\n  The view does not return "nam". It has: id, name, private. Did you mean "name"?\n\n1 error(s). Nothing was written.\n',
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
    ["build", "interface.vard-ui.ts", "--service", "vard.json"],
    ["check", "vard-ui.json"],
    ["types", "vard.json"],
    ["check", "nothing.json", "--service", "vard.json"],
    ["check", "vard-ui.json", "--service", "nothing.json"],
    ["build", "nothing.ts", "--service", "vard.json", "--out", "x.json"],
    ["build", "service.ts", "--service", "vard.json", "--out", "x.json"],
    ["check", "vard-ui.json", "--service", "vard.json", "--fast"],
  ]) {
    const result = run(...args);
    assert.equal(result.code, 2, args.join(" "));
    assert.ok(result.err.length > 0);
  }
  const help = run("--help");
  assert.equal(help.code, 0);
  for (const word of ["types", "build", "check", "--check", "--json", "--client", "Exit codes"]) {
    assert.ok(help.out.includes(word), word);
  }
});
