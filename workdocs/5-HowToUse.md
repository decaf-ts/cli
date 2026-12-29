### How to Use

- [Initial Setup](./workdocs/tutorials/For%20Developers.md#_initial-setup_)
- [Installation](./workdocs/tutorials/For%20Developers.md#installation)

#### Using the CLI

The Decaf-ts CLI provides a unified command-line interface for all Decaf-ts modules. Commander's built-in help lists the registered commands:

```bash
# Get general help (also `npx decaf -h`)
npx decaf help

# Get help for a specific module
npx decaf help <module-name>

# Run a command from a specific module
npx decaf <module-name> <command> [options]

# Built-in modules shipped with @decaf-ts/cli
npx decaf build --help
npx decaf release chain --help
npx decaf release dispatch --help
npx decaf utils --help
npx decaf utils libraries
npx decaf utils modules
```

There is no `decaf list` command; use `npx decaf help` to list registered commands.

#### Creating a CLI Module

To create a CLI module for your Decaf-ts package:

1. Create a source file named `cli-module.ts` inside a folder under `src/` (for example `src/hello-module/cli-module.ts`). Default-export a function returning a `Command` (the loader reads the function's `.name` before invoking it, so use a named function declaration):

```typescript
import { Command } from "@decaf-ts/cli";

export default function helloModule(): Command {
  return new Command("hello")
    .argument("<name>")
    .description("Say hello to someone")
    .action((name: string) => {
      console.log(`Hello, ${name}!`);
    });
}
```

Using the `Command` exported from `@decaf-ts/cli` (rather than `commander`) adds the standard decaf flags (`--version`, `--banner`, `--environmentFlag`, `--logLevel`, `--verbosity`, `--logFormat`, `--logStyle`, `--logPattern`) whenever `.action(...)` is called. The built-in module files use `commander` directly and declare their own flags.

2. Build the package with its normal `build` / `build:prod` pipeline (`build-scripts` from `@decaf-ts/utils`) so the module is emitted as `lib/esm/.../cli-module.js` and `lib/cjs/.../cli-module.cjs`. The crawler matches compiled `.js` / `.cjs` files named `cli-module`; it does not load TypeScript sources at runtime.

3. Ensure the package is installed in the workspace tree. `CliWrapper` scans the project root plus `node_modules/@decaf-ts/*` packages and sibling packages in the enclosing `node_modules`.

#### Using the CliWrapper Programmatically

You can also use the CliWrapper class programmatically in your own code:

```typescript
import { CliWrapper } from "@decaf-ts/cli";

// basePath defaults to the CLI module root; crawlLevels defaults to 4
const cli = new CliWrapper("./", 4);

cli
  .run(process.argv)
  .then(() => {
    console.log("CLI commands executed successfully");
  })
  .catch((error) => {
    console.error("Error executing CLI commands:", error);
  });
```

#### Module loading helpers (internal CLIUtils)

`CLIUtils` is defined in `src/utils.ts` and used internally by `CliWrapper` to:
- initialize a Commander command from a package's `package.json` (`initialize`)
- read package metadata (`packageName` strips the `@scope/`; `packageVersion`)
- load ESM/CommonJS modules from a path (`loadFromFile`, which unwraps the default export and rejects with `Failed to load from <path>`, preserving the original error on `cause`)

> **Known packaging gap:** `src/index.ts` currently exports only `CliWrapper`, `Command`, and `environment`; it does not re-export `CLIUtils`. `import { CLIUtils } from "@decaf-ts/cli"` therefore fails (`does not provide an export named 'CLIUtils'`). Use `CliWrapper` or `Command` from the package root; the `CLIUtils` export defect is recorded for CTO (`cli/src/index.ts:1-3`).

#### Built-in Modules

`@decaf-ts/cli` always registers three modules:

- `build`: forwards `--dev`, `--prod`, `--build-mode`, `--includes`, `--externals`, `--docs`, `--commands`, `--entry`, `--version` to `BuildScripts` from `@decaf-ts/utils`.
- `release`: `release chain` (alias `run`) and `release dispatch` forwarding to `ReleaseChainCommand` / `ReleaseChainDispatchCommand`.
- `utils`: `libraries`, `environment-export`, `print-all-banners`, `modules`, `run-all`, `npm-link`, `npm-token`, `tag-release`, `credentials` (`get`, `store`, `setup`, `git-helper`), `bundle`, and `build-docs`.

#### FAQ / Known Issues

- **My module is not discovered.** Confirm the compiled output is named `cli-module.js` or `cli-module.cjs` within `crawlLevels` (default `4`) of the scanned package root, and that the default export is a function returning a `Command` (optionally a `Promise<Command>`).
- **Why does `npx decaf list` fail?** There is no `list` command; `npx decaf help` lists registered commands and subcommands.
- **The loader says the default export is not a Command.** After invoking the exported function and awaiting a returned promise, it checks the returned value for `parseAsync`, `addCommand`, and `name` methods.
- **A discovered module is silently skipped.** When the command passes the basic shape check but lacks commander >= 14 help-grouping methods (`helpGroup`, `commandsGroup`, `optionsGroup`), the loader logs `Skipping CLI module under <file>: incompatible commander instance (...)` at `verbose` level and does not register it. This happens when a module bundles an older commander major such as commander@13; rebuild it against commander >= 14 so its help methods match the CLI's commander@15 runtime.
- **A discovered module duplicates a built-in.** Built-ins are loaded first; a discovered module with the same module key/command name is skipped.
- **Log level override.** `CliWrapper` attaches `--logLevel <level>` to discovered commands unless they already declare it; unknown levels fall back to `info` with a warning.
- **`CLIUtils` import fails.** It is not exported from the package root yet (`cli/src/index.ts:1-3`); this is a source/export gap recorded for CTO. Use `CliWrapper` or `Command`.

## Coding Principles

- group similar functionality in folders (analog to namespaces but without any namespace declaration)
- one class per file;
- one interface per file (unless interface is just used as a type);
- group types as other interfaces in a types.ts file per folder;
- group constants or enums in a constants.ts file per folder;
- group decorators in a decorators.ts file per folder;
- always import from the specific file, never from a folder or index file (exceptions for dependencies on other packages);
- prefer the usage of established design patters where applicable:
  - Singleton (can be an anti-pattern. use with care);
  - factory;
  - observer;
  - strategy;
  - builder;
  - etc;

## Release Documentation Hooks
Stay aligned with the automated release pipeline by reviewing [Dependencies](./workdocs/reports/DEPENDENCIES.md) after trying these recipes (updated on 2025-11-26).
