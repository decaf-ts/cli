import { Command } from "commander";
import fs from "fs";
import path from "path";
import { LoggedClass, Logger } from "@decaf-ts/logging";
import { CLIUtils } from "./utils";
import { banners, colorPalettes } from "./banners";
import { readSlogans } from "./slogans";
import { DecafCLieEnvironment } from "./environment";
import buildModule from "./build-module/cli-module";
import releaseModule from "./release-module/cli-module";
import utilsModule from "./utils-module/cli-module";
import {
  DEFAULT_LOG_LEVEL,
  applyLoggingConfig,
  configureModuleLogging,
  resolveLogLevel,
} from "./logging";
import {
  BannerLayout,
  buildBannerLayouts,
  renderBanner,
  selectBannerLayout as selectLayout,
} from "./banner-renderer";
import {
  crawl as crawlModules,
  findModuleRoot,
  getHostPath,
  getPackageNameFromRoot,
  getScopePackageRoots,
  getSiblingPackageRoots,
  isCommandInstance,
  isCompatibleCommandInstance,
} from "./module-discovery";
import { SloganPool } from "./slogan-pool";

const CLI_PACKAGE_NAME = "@decaf-ts/cli";

type CliModuleFactory = () => Command;

const INCLUDED_MODULE_FACTORIES: CliModuleFactory[] = [
  buildModule,
  releaseModule,
  utilsModule,
];

let bannerLayouts: BannerLayout[] | undefined;

const resolveModuleRoot = (): string => {
  if (typeof __dirname === "string") {
    return findModuleRoot(path.resolve(__dirname, ".."));
  }
  const entry = process.argv[1];
  if (entry) {
    return findModuleRoot(path.resolve(path.dirname(entry), "..", ".."));
  }
  return findModuleRoot(process.cwd());
};

const getBannerLayouts = (): BannerLayout[] => {
  if (!bannerLayouts) {
    bannerLayouts = buildBannerLayouts(banners);
  }
  return bannerLayouts;
};

/**
 * @description Utility class to handle CLI functionality from all Decaf modules
 * @summary This class provides a wrapper around Commander.js to handle CLI commands from different Decaf modules.
 * It crawls the filesystem to find CLI modules, loads them, and registers their commands.
 *
 * @param {string} [basePath] The base path to look for modules in. Defaults to `./`
 * @param {number} [crawlLevels] Number of folder levels to crawl to find modules from the basePath. Defaults to 4
 *
 * @example
 * // Create a new CLI wrapper and run it with custom options
 * const cli = new CliWrapper('./src', 2);
 * cli.run(process.argv).then(() => {
 *   console.log('CLI commands executed successfully');
 * });
 *
 * @class CliWrapper
 */
export class CliWrapper extends LoggedClass {
  private _command?: Command;
  private modules: Record<string, Command> = {};
  private includedModuleNames: Set<string> = new Set();
  private readonly rootPath: string;
  private readonly slogans: SloganPool;
  private readonly logLevelAttached = new WeakSet<Command>();
  private bannerPrinted = false;

  private static env = DecafCLieEnvironment;

  constructor(
    private basePath: string = DecafCLieEnvironment.cliModuleRoot,
    private crawlLevels = 4
  ) {
    super();
    this.rootPath = resolveModuleRoot();
    this.slogans = new SloganPool(
      this.rootPath,
      this.basePath,
      this.log
    );
  }

  /**
   * @description Retrieves and initializes the Commander Command object
   * @summary Lazy-loads the Command object, initializing it with the package name, description, and version
   * @return {Command} The initialized Command object
   * @private
   */
  private get command() {
    if (!this._command) {
      this._command = new Command();
      CLIUtils.initialize(this._command, this.rootPath);
    }
    return this._command;
  }

  /**
   * @description Loads and registers a module from a file
   * @summary Dynamically imports a CLI module from the specified file path, resolves its
   * command instance, and registers it in the modules collection. After the basic
   * command shape check, the module is validated with
   * {@link isCompatibleCommandInstance}; when the discovered instance comes from an
   * incompatible commander major (missing `helpGroup`, `commandsGroup`, or
   * `optionsGroup`, as with commander@13), the loader logs the skip reason at
   * `verbose` level and resolves to `undefined` without registering the module. This
   * prevents foreign commander instances from crashing commander@15 help rendering
   * via `sub.helpGroup()`.
   *
   * @param {string} filePath Path to the module file to load
   * @returns {Promise<string | undefined>} A promise that resolves to the registered module name, or `undefined` when the module is skipped for commander incompatibility or already-registered built-in duplication
   * @throws {Error} When module loading fails or the default export is not a command-like instance
   *
   * @private
   * @mermaid
   * sequenceDiagram
   *   autonumber
   *   participant CliWrapper
   *   participant CLIUtils
   *   participant Module
   *
   *   CliWrapper->>CLIUtils: loadFromFile(filePath)
   *   activate CLIUtils
   *   CLIUtils-->>CliWrapper: module
   *   deactivate CLIUtils
   *   CliWrapper->>CliWrapper: Resolve factory, name, and awaited command
   *   CliWrapper->>CliWrapper: isCommandInstance(module)
   *   alt Not a command shape
   *     CliWrapper-->>CliWrapper: throw export error
   *   else Command shape
   *     CliWrapper->>CliWrapper: isCompatibleCommandInstance(module)
   *     alt Incompatible commander major
   *       CliWrapper->>CliWrapper: log.verbose(skip reason)
   *       CliWrapper-->>CliWrapper: return undefined
   *     else Compatible commander major
   *       CliWrapper->>CliWrapper: ensureLogLevelSupport(module)
   *       CliWrapper->>CliWrapper: registerModule(name, module, moduleRoot)
   *       CliWrapper-->>CliWrapper: return name
   *     end
   *   end
   */
  private async load(filePath: string): Promise<string | undefined> {
    const log = this.log.for(this.load);
    let name: string;

    try {
      await configureModuleLogging(filePath);
      let module = await CLIUtils.loadFromFile(filePath);

      name = module.name as string;
      if (module instanceof Function) module = module() as any;
      if (module instanceof Promise) module = await module;

      if (!isCommandInstance(module))
        throw new Error(
          `You should export the instantiated Commands class as default.`
        );

      if (!isCompatibleCommandInstance(module)) {
        log.verbose(
          `Skipping CLI module under ${filePath}: incompatible commander instance (requires helpGroup, commandsGroup, and optionsGroup).`
        );
        return undefined;
      }

      this.ensureLogLevelSupport(module);

      const moduleRoot = findModuleRoot(path.dirname(filePath));
      const packageName = getPackageNameFromRoot(moduleRoot);
      if (
        packageName === CLI_PACKAGE_NAME &&
        this.includedModuleNames.has(name)
      ) {
        return undefined;
      }

      this.registerModule(name, module, moduleRoot, log);
    } catch (e: unknown) {
      throw new Error(
        `failed to load module under ${filePath}: ${e instanceof Error ? e.message : e}`,
        { cause: e }
      );
    }

    return name;
  }

  private registerModule(
    name: string,
    module: Command,
    moduleRoot: string,
    log: Logger
  ) {
    this.modules[name] = module;

    try {
      const records = readSlogans(log, moduleRoot);
      this.slogans.setModuleSlogans(name, records);
    } catch (e: unknown) {
      console.error(`Failed to load slogans for ${name}: ${e}`);
    }
  }

  /**
   * @description Finds and loads all CLI modules in the basePath
   * @summary Uses the crawl method to find all CLI modules in the specified base path,
   * then loads and registers each module as a subcommand
   *
   * @return {Promise<void>} A promise that resolves when all modules are loaded
   *
   * @private
   * @mermaid
   * sequenceDiagram
   *   participant CliWrapper
   *   participant Filesystem
   *   participant Module
   *
   *   CliWrapper->>Filesystem: Join basePath with cwd
   *   CliWrapper->>CliWrapper: crawl(basePath, crawlLevels)
   *   CliWrapper-->>CliWrapper: modules[]
   *   loop For each module
   *     alt Not @decaf-ts/cli
   *       CliWrapper->>CliWrapper: load(module, cwd)
   *       CliWrapper-->>CliWrapper: name
   *       CliWrapper->>CliWrapper: Check if command exists
   *       alt Command doesn't exist
   *         CliWrapper->>Command: command(name).addCommand(modules[name])
   *       end
   *     end
   *   end
   *   CliWrapper->>Console: Log loaded modules
   */
  private async boot() {
    const log = this.log.for(this.boot);
    this.ensureLogLevelSupport(this.command);
    this.updateLogLevel(DEFAULT_LOG_LEVEL);
    this.loadIncludedModules();

    const basePath = getHostPath(this.rootPath, this.basePath);
    const seen = new Set<string>();
    await this.loadModulesFromPath(basePath, seen, log);

    const scopePaths = getScopePackageRoots(this.rootPath, basePath);
    for (const scopePath of scopePaths) {
      await this.loadModulesFromPath(scopePath, seen, log);
    }

    const siblingPackageRoots = getSiblingPackageRoots(this.rootPath);
    for (const siblingRoot of siblingPackageRoots) {
      await this.loadModulesFromPath(siblingRoot, seen, log);
    }

    log.silly(
      `loaded modules:\n${Object.keys(this.modules)
        .map((k) => `- ${k}`)
        .join("\n")}`
    );
  }

  private loadIncludedModules() {
    const log = this.log.for(this.loadIncludedModules);
    for (const factory of INCLUDED_MODULE_FACTORIES) {
      try {
        const moduleName = factory.name;
        if (!moduleName || this.includedModuleNames.has(moduleName)) {
          continue;
        }

        const command = factory();
        if (!isCommandInstance(command)) {
          continue;
        }
        this.ensureLogLevelSupport(command);

        this.includedModuleNames.add(moduleName);
        this.registerModule(moduleName, command, this.rootPath, log);

        if (!this.command.commands.some((cmd) => cmd.name() === moduleName)) {
          this.command.addCommand(command);
        }
      } catch (error: unknown) {
        console.error(
          `failed to load included module ${factory.name}: ${
            error instanceof Error ? error.message : error
          }`
        );
      }
    }
  }

  private async loadModulesFromPath(
    basePath: string,
    seen: Set<string>,
    log: Logger
  ) {
    if (!fs.existsSync(basePath)) {
      return;
    }

    try {
      if (!fs.statSync(basePath).isDirectory()) {
        return;
      }
    } catch {
      return;
    }

    const modules = this.crawl(basePath, this.crawlLevels);

    for (const module of modules) {
      const resolved = path.resolve(module);
      if (seen.has(resolved)) {
        continue;
      }
      seen.add(resolved);

      let name: string | undefined;
      try {
        name = await this.load(resolved);
      } catch (e: unknown) {
        console.error(e);
        continue;
      }
      if (!name) {
        continue;
      }

      const alreadyRegistered = this.command.commands.some(
        (cmd) => cmd.name() === name
      );
      if (alreadyRegistered) {
        log.verbose(`Command ${name} already registered; skipping duplicate`);
        continue;
      }

      try {
        this.command.addCommand(this.modules[name]);
      } catch (e: unknown) {
        console.error(e);
      }
    }
  }

  private ensureLogLevelSupport(command: Command) {
    if (this.logLevelAttached.has(command)) {
      return;
    }

    this.logLevelAttached.add(command);

    const hasLogLevelOption = command.options.some(
      (option) => option.long === "--logLevel"
    );
    if (!hasLogLevelOption) {
      command.option(
        "--logLevel <level>",
        "Override the CLI log level (error, warn, info, verbose, debug, trace, silly)",
        DEFAULT_LOG_LEVEL
      );
    }

    command.hook("preAction", (_, actionCommand) => {
      const opts = actionCommand.opts() as Record<string, unknown>;
      this.updateLogLevel(opts.logLevel as string | undefined);
    });

    for (const subCommand of command.commands) {
      this.ensureLogLevelSupport(subCommand);
    }
  }

  private updateLogLevel(level?: string) {
    applyLoggingConfig(resolveLogLevel(level));
  }

  /**
   * @description Recursively searches for CLI module files in the directory structure
   * @summary Crawls the basePath up to the specified number of folder levels to find files named according to CLI_FILE_NAME
   *
   * @param {string} basePath The absolute base path to start searching in
   * @param {number} [levels=2] The maximum number of directory levels to crawl
   * @return {string[]} An array of file paths to CLI modules
   *
   * @private
   */
  private crawl(basePath: string, levels: number = 2) {
    return crawlModules(basePath, levels);
  }

  /**
   * @description Selects a slogan for the banner.
   * @summary Delegates to the underlying {@link SloganPool}, optionally prioritizing a
   * specific module's slogans.
   * @protected
   * @param {string} [priorityModule] - Module name whose slogans should be preferred.
   * @returns {string} The selected slogan.
   */
  protected getSlogan(priorityModule?: string): string {
    return this.slogans.getSlogan(priorityModule);
  }

  /**
   * @description Prints the CLI banner once for the process.
   * @summary Selects a slogan (preferring the module named by the arguments) and a fitting
   * banner layout, then renders the banner. Subsequent calls are ignored, and slogan
   * resolution failures fall back to the default Decaf slogan.
   * @protected
   * @param {string[]} [args] - CLI arguments used to infer the priority module.
   * @returns {void}
   */
  protected printBanner(args?: string[]) {
    if (this.bannerPrinted) {
      return;
    }
    this.bannerPrinted = true;

    let message: string;
    try {
      const priorityModule = this.getPriorityModule(args);
      message = this.getSlogan(priorityModule);
    } catch {
      message = "Decaf: strongly brewed TypeScript.";
    }

    this.writeBanner(message, this.selectBannerLayout());
  }

  private shouldSuppressBanner(args?: string[]) {
    if (!args || args.length === 0) {
      return false;
    }

    return args.some((arg) => {
      if (!arg) return false;
      return arg === "-h" || arg === "--help" || arg === "help";
    });
  }

  private writeBanner(message: string, bannerLayout: BannerLayout) {
    renderBanner(message, bannerLayout, colorPalettes);
  }

  private selectBannerLayout(): BannerLayout {
    return selectLayout(getBannerLayouts());
  }

  private getPriorityModule(args?: string[]): string | undefined {
    if (!args || args.length <= 2) return undefined;
    const candidates = args.slice(2);
    for (const item of candidates) {
      if (!item || item.startsWith("-")) continue;
      const trimmed = item.trim();
      if (!trimmed) continue;
      if (this.modules[trimmed]) {
        return trimmed;
      }
      return trimmed;
    }
    return undefined;
  }

  /**
   * @description Executes the CLI with the provided arguments
   * @summary Boots the CLI by loading all modules, then parses and executes the command specified in the arguments
   *
   * @param {string[]} [args=process.argv] Command line arguments to parse and execute
   * @return {Promise<void>} A promise that resolves when the command execution is complete
   *
   * @mermaid
   * sequenceDiagram
   *   participant Client
   *   participant CliWrapper
   *   participant Command
   *
   *   Client->>CliWrapper: run(args)
   *   CliWrapper->>CliWrapper: boot()
   *   Note over CliWrapper: Loads all modules
   *   CliWrapper->>Command: parseAsync(args)
   *   Command-->>CliWrapper: result
   *   CliWrapper-->>Client: result
   */
  async run(args: string[] = process.argv) {
    await this.boot();
    if (DecafCLieEnvironment.banner && !this.shouldSuppressBanner(args)) {
      this.bannerPrinted = false;
      this.printBanner(args);
    }
    return await this.command.parseAsync(args);
  }

  /**
   * @description Accumulates additional values into the static CLI environment.
   * @summary Merges the supplied object into the wrapper's static environment via
   * `accumulate`, so later `getEnv` calls and `environment-export` reflect the update.
   * @static
   * @param {object} obj - Environment values to accumulate.
   * @returns {void}
   * @example
   * CliWrapper.accumulateEnvironment({ feature: true });
   */
  static accumulateEnvironment(obj: object) {
    this.env = this.env.accumulate(obj) as any;
  }

  /**
   * @description Returns the current static CLI environment.
   * @summary Exposes the accumulated {@link DecafCLieEnvironment} values used by the CLI
   * wrapper and the `environment-export` command.
   * @static
   * @returns {Object} The accumulated CLI environment.
   * @example
   * const env = CliWrapper.getEnv();
   */
  static getEnv() {
    return this.env;
  }
}
