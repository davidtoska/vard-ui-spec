import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compile as compileService } from "vard-spec";
import { ICONS, validate } from "vard-ui-format";
import * as library from "../src/index.ts";
import ordersSpec from "./fixtures/orders.vard.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path: string) => readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
const examples = (path: string) =>
  [...read(path).matchAll(/```ts\n([\s\S]*?)```/g)].map((m) => m[1]!);
const service = JSON.parse(read("examples/tasks/vard.json"));
// Inside the package, so that the examples can import it by its own name.
const dir = mkdtempSync(join(root, "test", "docs-"));
after(() => rmSync(dir, { recursive: true, force: true }));

const PRELUDE = `
import { compile, field, fixed, group, interfaceFor, link, me, output, param, screen, serviceTypes, text, today } from "vard-ui-spec";
import { type Service, service } from "./service.ts";
import { type Service as Orders, service as orders } from "./orders.ts";
const ui = interfaceFor<Service>(service);
void [compile, serviceTypes];
`;
// The service of the one example that the tasks service cannot give: rows of a relation to many.
const orders = library.serviceTypes(compileService(ordersSpec), { client: "web" });

// The anchor that a heading gets.
const anchorOf = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .replaceAll(" ", "-");

test("the code in the documentation works", async () => {
  copyFileSync(join(root, "examples/tasks/service.ts"), join(dir, "service.ts"));
  copyFileSync(join(root, "examples/tasks/vard.json"), join(dir, "vard.json"));
  writeFileSync(join(dir, "orders.ts"), orders);
  const files = { "readme.ts": "README.md", "start.ts": "docs/getting-started.md" };
  for (const [file, path] of Object.entries(files)) {
    const found = examples(path);
    assert.equal(found.length, 1, path);
    writeFileSync(join(dir, file), found[0]!);
  }
  writeFileSync(
    join(dir, "guide.ts"),
    PRELUDE +
      examples("docs/guide.md")
        .map((code) => `{\n${code}}`)
        .join("\n"),
  );
  writeFileSync(join(dir, "tsconfig.json"), '{"extends":"../../tsconfig.json","include":["."]}');
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", dir], {
    stdio: ["ignore", "inherit", "inherit"],
  });
  const load = (file: string) => import(pathToFileURL(join(dir, file)).href);
  for (const file of Object.keys(files)) {
    const result = validate(library.compile((await load(file)).default), service);
    assert.deepEqual(result, { valid: true, errors: [], warnings: [] }, file);
  }
  await load("guide.ts");

  // What the page for getting started says about the mistake in it.
  const start = read("docs/getting-started.md");
  const wrong = examples("docs/getting-started.md")[0]!.replace(
    '        params: { project_id: param("project_id") },\n',
    "",
  );
  writeFileSync(
    join(dir, "wrong.ts"),
    wrong.replace(
      "import { field, interfaceFor, param, screen }",
      "import { field, interfaceFor, screen }",
    ),
  );
  const cli = [
    join(root, "dist/cli.js"),
    "build",
    "wrong.ts",
    "--service",
    "vard.json",
    "--out",
    "wrong.json",
  ];
  const result = spawnSync(process.execPath, cli, { cwd: dir, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.ok(start.includes(`\`\`\`\n${result.stderr}\`\`\``), result.stderr);
});

test("the guide covers the whole language, and names only what exists", () => {
  const guide = read("docs/guide.md");
  for (const name of Object.keys(library)) assert.ok(guide.includes(name), name);
  for (const name of Object.keys(library.interfaceFor({ id: "x", version: "1" }))) {
    assert.ok(guide.includes(`ui.${name}(`), name);
  }
  // The line of service.ts that the guide shows is the line that is written.
  const shown = guide.match(/^"order\.get": .*$/m)![0];
  assert.ok(orders.includes(`\n    ${shown}\n`), shown);
  // The options of a filter and of rows, as the guide lists them, are those of the format.
  const schema = JSON.parse(read("node_modules/vard-ui-format/schema/vard-ui-1.schema.json"));
  const keys = (heading: string) =>
    [
      ...guide
        .split(`\n### ${heading}\n`)[1]!
        .split("\n## ")[0]!
        .matchAll(/^\| `([a-z]+)` \|/gm),
    ]
      .map((m) => m[1])
      .sort();
  // The object of the schema that has the keys `marks`, wherever it is.
  const inSchema = (marks: string[], node: any = schema): string[] | undefined => {
    if (typeof node !== "object" || node === null) return undefined;
    if (node.properties && marks.every((mark) => Object.hasOwn(node.properties, mark)))
      return Object.keys(node.properties).sort();
    for (const inner of Object.values(node)) {
      const found = inSchema(marks, inner);
      if (found) return found;
    }
    return undefined;
  };
  assert.deepEqual(keys("Filters"), inSchema(["param", "initial"]));
  assert.deepEqual(keys("rows"), inSchema(["relation"]));
  const listed = guide
    .match(/The icons are (.+)\./)![1]!
    .replaceAll(" and ", ", ")
    .replaceAll("`", "")
    .split(", ");
  assert.deepEqual(listed, [...ICONS]);
  const rules = read("node_modules/vard-ui-format/spec/4-rules.md");
  for (const [, code] of guide.matchAll(/`([A-Z]+_[A-Z_]+)`/g))
    assert.ok(rules.includes(`| \`${code}\` |`), code);
});

test("the guide says the same as the format about an emptied filter with a default", () => {
  const rule = "cannot be emptied, with or without `initial`, unless the param may be `null`";
  const format = read("node_modules/vard-ui-format/spec/3-rendering.md");
  assert.ok(format.includes(rule), "the format");
  const filters = read("docs/guide.md").split("\n### Filters\n")[1]!.split("\n## ")[0]!;
  const lines = filters.split("\n");
  const withDefault = lines.filter((line) =>
    line.startsWith("- A filter for a param with a `default`"),
  );
  assert.equal(withDefault.length, 1);
  assert.ok(withDefault[0]!.includes(rule), withDefault[0]);
  assert.ok(withDefault[0]!.includes("sent as `null`, and never left out"), withDefault[0]);
  // The general rule does not hold for such a param, and says so itself.
  const general = lines.find((line) =>
    line.startsWith("- A filter the user left empty is not sent"),
  );
  assert.match(general!, /not sent, unless its param has a `default`/);
});

test("the guide has everything that the format leaves out on purpose", () => {
  const page = "https://github.com/davidtoska/vard-ui-format/blob/main/docs/left-out.md";
  const leftOut = read("node_modules/vard-ui-format/docs/left-out.md");
  const reasons = [...leftOut.matchAll(/^## (.+)$/gm)].map((m) => anchorOf(m[1]!)).sort();
  assert.ok(reasons.length > 0);
  const table = read("docs/guide.md")
    .split("\n## What cannot be written\n")[1]!
    .split("\n## ")[0]!
    .split("\n")
    .filter((line) => line.startsWith("| "));
  const linked = table.flatMap((line) =>
    line
      .split(`](${page}#`)
      .slice(1)
      .map((rest) => rest.split(")")[0]!),
  );
  // One row for each, and no link to a heading that is not there.
  assert.deepEqual(linked.sort(), reasons);
});

test("the version is the same as the format's", () => {
  const { version, dependencies } = JSON.parse(read("package.json"));
  assert.equal(JSON.parse(read("node_modules/vard-ui-format/package.json")).version, version);
  // Beside the format in one repository it is the folder. On its own it is the tag of the version.
  const format = dependencies["vard-ui-format"];
  assert.ok(format === "workspace:*" || format.endsWith(`#v${version}`), format);
  assert.ok(read("docs/getting-started.md").includes(`vard-ui-spec#v${version}\n`));
  assert.ok(read("README.md").includes(`Status: ${version},`));
  assert.ok(read("CHANGELOG.md").includes(`\n## ${version} (`));
});

test("the command in the documentation is the command", () => {
  const usage = spawnSync(process.execPath, [join(root, "dist/cli.js"), "--help"], {
    encoding: "utf8",
  }).stdout;
  for (const page of ["README.md", "docs/getting-started.md"]) {
    for (const [, line] of read(page).matchAll(/^(vard-ui [a-z]+ .*)$/gm)) {
      const [, action, ...rest] = line!.split(" ");
      assert.ok(usage.includes(`vard-ui ${action} `), line);
      for (const option of rest.filter((word) => word.startsWith("--")))
        assert.ok(usage.includes(option), line);
    }
  }
});

test("links in the documentation lead somewhere", () => {
  const docs = readdirSync(join(root, "docs")).map((file) => `docs/${file}`);
  for (const from of ["README.md", "CHANGELOG.md", "AGENTS.md", ...docs]) {
    for (const [, link] of read(from).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      const [path, anchor] = link!.split("#");
      const target = path ? join(dirname(from), path) : from;
      const anchors = [...read(target).matchAll(/^#+ (.+)$/gm)].map((m) => anchorOf(m[1]!));
      if (anchor) assert.ok(anchors.includes(anchor), `${from}: ${link}`);
    }
  }
});
