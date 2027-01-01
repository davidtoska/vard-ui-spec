// Builds the example: the service, its names, and the interface. With --check it only compares.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const check = process.argv.includes("--check") ? ["--check"] : [];
const dir = "examples/tasks";
const run = (...args: string[]) => {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

const service = `${dir}/vard.json`;
run(
  "node_modules/vard-spec/dist/cli.js",
  "build",
  `${dir}/service.vard.ts`,
  "--out",
  service,
  ...check,
);
run("dist/cli.js", "types", service, "--client", "web", "--out", `${dir}/service.ts`, ...check);
run(
  "dist/cli.js",
  "build",
  `${dir}/interface.vard-ui.ts`,
  "--service",
  service,
  "--out",
  `${dir}/vard-ui.json`,
  ...check,
);
