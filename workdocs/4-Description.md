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
