// Writes api.txt: everything the package offers in TypeScript. With --check it only compares.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const INTERNAL = ["cli.d.ts"];
const text = readdirSync("dist")
  .filter((file) => file.endsWith(".d.ts") && !INTERNAL.includes(file))
  .sort()
  .map((file) => {
    const code = readFileSync(`dist/${file}`, "utf8")
      .replaceAll("\r\n", "\n")
      .replace(/^\s*\/\*\*[\s\S]*?\*\/\n/gm, "");
    return `// ${file}\n${code}`;
  })
  .join("\n");

if (!process.argv.includes("--check")) writeFileSync("api.txt", text);
else if (readFileSync("api.txt", "utf8").replaceAll("\r\n", "\n") !== text) {
  console.error("The public interface has changed. See docs/stability.md, then run pnpm api.");
  process.exitCode = 1;
}
