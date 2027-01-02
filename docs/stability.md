# Stability

**The goal is to freeze this language at 1.0.0, with a public interface that never breaks.** People and tools should be able to rely on it for years. It is therefore small, and changes slowly.

## What you can rely on

| What | Locked by |
|---|---|
| **The same interface gives the same document**, also its ids | `examples/tasks/vard-ui.json`, and `test/compile.test.ts` |
| Everything exported from `vard-ui-spec` | `api.txt` |
| The file that `vard-ui types` writes | `examples/tasks/service.ts`, and `test/types.test.ts` for relations, totals and choice sets |
| The `vard-ui` commands, their options and exit codes, and which options each command takes | `test/cli.test.ts` |
| The JSON from `--json`, except the messages | `test/cli.test.ts` |

You cannot rely on the wording of messages, or on files inside `dist`.

## Versions

| Change | From 1.0.0 |
|---|---|
| Fixed bugs, better messages and documentation | patch |
| New functions and options, and support for a newer vard-ui/1 | minor |
| Something is removed or renamed, or an interface gives another document | major |

vard-ui-spec and vard-ui-format always have the same version, so a new number may come without changes here. The changelog then says so.

Before 1.0.0, a minor version may break things. Every such change is in the [changelog](../CHANGELOG.md).

## Before 1.0.0

1. vard-ui-format is ready to be frozen. Both become 1.0.0 together.
2. A real application has its interface written in the language, without a need to change it.
3. An AI has written an interface for a service it had not seen, from the guide alone.

## Changing something that is locked

`pnpm check` fails when the public interface changes. If the change is wanted, run `pnpm api`, write it in the changelog, and let a person approve the difference in `api.txt`.
