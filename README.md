![Banner](./workdocs/assets/decaf-logo.svg)

## Decaf-ts CLI

A modular command-line interface framework for Decaf-ts that dynamically discovers and loads CLI modules from different packages. The CLI provides a unified entry point (`decaf`) for executing commands from various Decaf modules, making it easy to extend with new functionality without modifying the core CLI code.

> Release docs refreshed on 2025-11-26. See [workdocs/reports/DEPENDENCIES.md](./workdocs/reports/DEPENDENCIES.md) for the dependency report.

![Licence](https://img.shields.io/github/license/decaf-ts/cli.svg?style=plastic)
![GitHub language count](https://img.shields.io/github/languages/count/decaf-ts/cli?style=plastic)
![GitHub top language](https://img.shields.io/github/languages/top/decaf-ts/cli?style=plastic)

[![Build & Test](https://github.com/decaf-ts/cli/actions/workflows/jest-coverage.yaml/badge.svg?event=pull_request)](https://github.com/decaf-ts/cli/actions/workflows/jest-coverage.yaml)
[![CodeQL](https://github.com/decaf-ts/cli/actions/workflows/codeql-analysis.yml/badge.svg)](https://github.com/decaf-ts/cli/actions/workflows/codeql-analysis.yml)[![Snyk Analysis](https://github.com/decaf-ts/cli/actions/workflows/snyk-analysis.yaml/badge.svg)](https://github.com/decaf-ts/cli/actions/workflows/snyk-analysis.yaml)
[![Release](https://github.com/decaf-ts/cli/actions/workflows/release-on-merge-pr.yml/badge.svg?event=pull_request)](https://github.com/decaf-ts/cli/actions/workflows/release-on-merge-pr.yml)

![Open Issues](https://img.shields.io/github/issues/decaf-ts/cli.svg)
![Closed Issues](https://img.shields.io/github/issues-closed/decaf-ts/cli.svg)
![Pull Requests](https://img.shields.io/github/issues-pr-closed/decaf-ts/cli.svg)
![Maintained](https://img.shields.io/badge/Maintained%3F-yes-green.svg)

![Line Coverage](workdocs/reports/coverage/badge-lines.svg)
![Function Coverage](workdocs/reports/coverage/badge-functions.svg)
![Statement Coverage](workdocs/reports/coverage/badge-statements.svg)
![Branch Coverage](workdocs/reports/coverage/badge-branches.svg)


![Forks](https://img.shields.io/github/forks/decaf-ts/cli.svg)
![Stars](https://img.shields.io/github/stars/decaf-ts/cli.svg)
![Watchers](https://img.shields.io/github/watchers/decaf-ts/cli.svg)

![Node Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Fcli%2Fmaster%2Fpackage.json&label=Node&query=$.engines.node&colorB=blue)
![NPM Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Fcli%2Fmaster%2Fpackage.json&label=NPM&query=$.engines.npm&colorB=purple)

Documentation available [here](https://decaf-ts.github.io/cli/)

Minimal size: 15 KB kb gzipped


### Description

The Decaf-ts CLI is a powerful and extensible command-line interface framework designed to provide a unified entry point for all Decaf-ts modules. It enables developers to create modular CLI commands that can be discovered and executed through a single command-line tool.

#### Core Components

1. **CliWrapper**: The central class that manages the discovery, loading, and execution of CLI modules. It:
   - Scans the project (`basePath`), installed `@decaf-ts/*` packages under `node_modules`, and sibling packages in the enclosing `node_modules` tree
   - Dynamically loads modules using JavaScript's import system (ESM and CommonJS)
   - Registers commands with Commander.js
   - Provides a simple API for running commands
   - Always registers the built-in `build`, `release`, and `utils` modules

2. **CLIUtils** (internal, `src/utils.ts`): A utility class that provides helper methods for:
   - Loading modules from files (`loadFromFile`)
   - Normalizing imports between ESM and CommonJS formats (`normalizeImport`)
   - Retrieving package information (`packageName`, `packageVersion`)
   - Initializing Commander.js commands (`initialize`)
   - Currently not re-exported from `src/index.ts` (known gap recorded for CTO)

3. **CLI Module System**: A standardized way for Decaf-ts packages to expose CLI functionality:
   - Modules are discovered by compiled filename (`cli-module.js` or `cli-module.cjs`; source files are named `cli-module.ts`)
   - The default export must be a function returning a Commander `Command` (optionally a `Promise<Command>`); the loader reads the function name before invoking it
   - Discovered commands must be compatible with the CLI's commander major (>=14), exposing `helpGroup`, `commandsGroup`, and `optionsGroup`. Instances from older commander majors (for example commander@13) are skipped with a verbose log message instead of being registered, because commander@15 help rendering calls `sub.helpGroup()` and crashes on them
   - Modules can define their own subcommands and options

#### Key Features

- **Dynamic Discovery**: Automatically finds CLI modules in the project, `@decaf-ts` scope packages, and sibling packages
- **Modular Architecture**: Each module can define its own commands independently
- **Extensible**: New commands can be added without modifying the core CLI code
- **Unified Interface**: All commands are accessible through the single `decaf` command
- **Self-documenting**: Leverages Commander.js to provide help text and usage information

#### Technical Details

The CLI uses a recursive filesystem crawler to find modules up to a configurable depth (default `4`). It handles both ESM and CommonJS module formats, making it compatible with various JavaScript environments. The command structure follows the pattern:

```
decaf <module> <command> [options]
```

Where `<module>` is the name of a Decaf-ts module (or a built-in such as `build`, `release`, or `utils`) and `<command>` is a specific command provided by that module.

The package binary is `decaf`, built from `src/bin/cli.ts` to `lib/cjs/bin/cli.cjs` with a `#!/usr/bin/env node` shebang.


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


### Related

[![decaf-ts](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=decaf-ts)](https://github.com/decaf-ts/decaf-ts)
[![for-fabric](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=for-fabric)](https://github.com/decaf-ts/for-fabric)
[![for-angular](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=for-angular)](https://github.com/decaf-ts/for-angular)
[![decorator-validation](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=decorator-validation)](https://github.com/decaf-ts/decorator-validation)
[![db-decorators](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=db-decorators)](https://github.com/decaf-ts/db-decorators)
[![utils](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=utils)](https://github.com/decaf-ts/utils)


### Social

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/decaf-ts/)




#### Languages

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![NodeJS](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![ShellScript](https://img.shields.io/badge/Shell_Script-121011?style=for-the-badge&logo=gnu-bash&logoColor=white)

## Getting help

If you have bug reports, questions or suggestions please [create a new issue](https://github.com/decaf-ts/ts-workspace/issues/new/choose).

## Contributing

I am grateful for any contributions made to this project. Please read [this](./workdocs/tutorials/Contributing.md) to get started.

## Supporting

The first and easiest way you can support it is by [Contributing](./workdocs/tutorials/Contributing.md). Even just finding a typo in the documentation is important.

Financial support is always welcome and helps keep both me and the project alive and healthy.

So if you can, if this project in any way. either by learning something or simply by helping you save precious time, please consider donating.

## License

This project is released under the [Mozilla Public License 2.0](./LICENSE.md).

By developers, for developers...
