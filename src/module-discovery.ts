import { Command } from "commander";
import fs from "fs";
import path from "path";
import { CLI_FILE_NAME } from "./constants";

const CLI_MODULE_EXTENSIONS =
  typeof __dirname === "undefined" ? "[cm]?js" : "[cm]js";

/**
 * @description Commander help-grouping methods required for compatibility.
 * @summary Lists the `Command` methods introduced in commander >= 14 that the CLI
 * relies on when building grouped help output. A discovered command instance must
 * expose every listed method as a function to be treated as compatible; foreign
 * instances from older majors (for example commander@13) lack them and must be
 * skipped before commander@15 help rendering calls `sub.helpGroup()`.
 * @constant COMMAND_COMPATIBILITY_METHODS
 * @type {string[]}
 * @memberOf module:CLI
 */
const COMMAND_COMPATIBILITY_METHODS = [
  "helpGroup",
  "commandsGroup",
  "optionsGroup",
] as const;

/**
 * @description Recursively finds CLI module files under a directory.
 * @summary Walks `basePath` up to `levels` nested directory levels and collects files whose
 * name matches {@link CLI_FILE_NAME} with a JavaScript/CommonJS module extension.
 * @param {string} basePath - Directory to search.
 * @param {number} [levels=2] - Maximum directory depth to descend.
 * @returns {string[]} Absolute paths of discovered CLI module files.
 * @function crawl
 * @example
 * const files = crawl(process.cwd(), 2);
 * @memberOf module:CLI
 */
export function crawl(basePath: string, levels: number = 2): string[] {
  if (levels < 0) return [];
  return fs.readdirSync(basePath).reduce((accum: string[], file) => {
    file = path.join(basePath, file);
    if (fs.statSync(file).isDirectory()) {
      if (levels > 0) {
        accum.push(...crawl(file, levels - 1));
      }
    } else if (
      file.match(new RegExp(`${CLI_FILE_NAME}\\.${CLI_MODULE_EXTENSIONS}$`))
    ) {
      accum.push(file);
    }
    return accum;
  }, []);
}

/**
 * @description Finds the nearest ancestor directory containing a `package.json`.
 * @summary Walks upward from `initialDir` toward the filesystem root, returning the first
 * directory with a `package.json`, or `initialDir` when none is found.
 * @param {string} initialDir - Starting directory for the upward search.
 * @returns {string} The module root directory.
 * @function findModuleRoot
 * @example
 * const root = findModuleRoot("/repo/packages/cli/lib");
 * @memberOf module:CLI
 */
export function findModuleRoot(initialDir: string): string {
  let current = initialDir;
  const root = path.parse(initialDir).root;
  while (true) {
    if (fs.existsSync(path.join(current, "package.json"))) {
      return current;
    }
    if (current === root) break;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return initialDir;
}

/**
 * @description Finds the enclosing `node_modules` directory for a path.
 * @summary Walks upward from `startPath`, including the path itself and the filesystem
 * root, returning the first directory whose basename is `node_modules`.
 * @param {string} startPath - Starting path for the upward search.
 * @returns {string | undefined} The enclosing `node_modules` directory, or `undefined`.
 * @function findEnclosingNodeModules
 * @example
 * const nodeModules = findEnclosingNodeModules("/repo/node_modules/@decaf-ts/cli");
 * @memberOf module:CLI
 */
export function findEnclosingNodeModules(startPath: string): string | undefined {
  let current = startPath;
  const root = path.parse(startPath).root;
  while (current && current !== root) {
    if (path.basename(current) === "node_modules") {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  if (path.basename(root) === "node_modules") {
    return root;
  }
  return undefined;
}

/**
 * @description Lists sibling package directories within the enclosing `node_modules`.
 * @summary Expands scoped `@scope` directories and ordinary packages under the enclosing
 * `node_modules`, excluding `rootPath` and hidden entries. Returns an empty list when no
 * enclosing `node_modules` exists or it cannot be read.
 * @param {string} rootPath - Package root path to exclude from the results.
 * @returns {string[]} Absolute paths of sibling package directories.
 * @function getSiblingPackageRoots
 * @example
 * const siblings = getSiblingPackageRoots("/repo/node_modules/@decaf-ts/cli");
 * @memberOf module:CLI
 */
export function getSiblingPackageRoots(rootPath: string): string[] {
  const nodeModulesRoot = findEnclosingNodeModules(rootPath);
  if (!nodeModulesRoot) {
    return [];
  }

  const siblingRoots = new Set<string>();

  try {
    const entries = fs.readdirSync(nodeModulesRoot, {
      withFileTypes: true,
    });

    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) {
        continue;
      }

      const entryPath = path.join(nodeModulesRoot, entry.name);

      if (entry.name.startsWith("@")) {
        try {
          const scopedEntries = fs.readdirSync(entryPath, {
            withFileTypes: true,
          });
          for (const scopedEntry of scopedEntries) {
            if (!scopedEntry.isDirectory()) continue;
            const scopedPath = path.join(entryPath, scopedEntry.name);
            if (scopedPath === rootPath) continue;
            siblingRoots.add(scopedPath);
          }
        } catch {
          continue;
        }
        continue;
      }

      if (entryPath === rootPath) {
        continue;
      }
      siblingRoots.add(entryPath);
    }
  } catch {
    // Ignore node_modules access problems
  }

  return Array.from(siblingRoots);
}

/**
 * @description Lists installed `@decaf-ts` package roots for the root and host modules.
 * @summary Reads the `node_modules/@decaf-ts` scope directory under both `rootPath` and
 * `hostPath` (deduplicating when equal) and returns each package directory found.
 * Inaccessible or missing scope directories are skipped.
 * @param {string} rootPath - CLI package root path.
 * @param {string} hostPath - Host project path.
 * @returns {string[]} Absolute paths of installed scoped package directories.
 * @function getScopePackageRoots
 * @example
 * const roots = getScopePackageRoots(root, process.cwd());
 * @memberOf module:CLI
 */
export function getScopePackageRoots(
  rootPath: string,
  hostPath: string
): string[] {
  const scopeRoots = new Set<string>();
  const candidates = [rootPath];
  if (hostPath !== rootPath) {
    candidates.push(hostPath);
  }

  for (const candidate of candidates) {
    const scopeDir = path.join(candidate, "node_modules", "@decaf-ts");
    try {
      if (!fs.existsSync(scopeDir) || !fs.statSync(scopeDir).isDirectory()) {
        continue;
      }

      const entries = fs.readdirSync(scopeDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        scopeRoots.add(path.join(scopeDir, entry.name));
      }
    } catch {
      // ignore inaccessible nodes
    }
  }

  return Array.from(scopeRoots);
}

/**
 * @description Resolves a base path against the module root.
 * @summary Resolves `basePath` relative to `rootPath` into an absolute path.
 * @param {string} rootPath - Module root directory.
 * @param {string} basePath - Base path (absolute or relative to `rootPath`).
 * @returns {string} The resolved absolute path.
 * @function getHostPath
 * @example
 * const host = getHostPath("/repo", "./src");
 * @memberOf module:CLI
 */
export function getHostPath(rootPath: string, basePath: string): string {
  return path.resolve(rootPath, basePath);
}

/**
 * @description Reads the package name from a directory's `package.json`.
 * @summary Reads and parses `package.json` under `root`, returning its string `name` field.
 * Returns `undefined` when the file is missing, unreadable, invalid, or has no string name.
 * @param {string} root - Directory expected to contain a `package.json`.
 * @returns {string | undefined} The package name, when available.
 * @function getPackageNameFromRoot
 * @example
 * const name = getPackageNameFromRoot("/repo");
 * @memberOf module:CLI
 */
export function getPackageNameFromRoot(root: string): string | undefined {
  try {
    const pkgPath = path.join(root, "package.json");
    if (!fs.existsSync(pkgPath)) {
      return undefined;
    }
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    return typeof pkg.name === "string" ? pkg.name : undefined;
  } catch {
    return undefined;
  }
}

/**
 * @description Checks whether a value has the basic shape of a Commander command.
 * @summary Accepts real `Command` instances or object shapes exposing `parseAsync`,
 * `addCommand`, and `name` functions, allowing multiple bundles of commander to
 * interoperate at a structural level. This is only a basic shape guard: it does not
 * verify that the instance exposes the help-grouping methods the CLI requires, so
 * callers must pair it with {@link isCompatibleCommandInstance} before registering a
 * discovered module. Modules must be built against commander >= 14 to remain
 * compatible.
 * @param {unknown} value - Value to test.
 * @returns {boolean} `true` when the value has the basic Commander command shape.
 * @function isCommandInstance
 * @example
 * const ready = isCommandInstance(module);
 * @memberOf module:CLI
 */
export function isCommandInstance(value: unknown): value is Command {
  if (value instanceof Command) return true;
  if (!value || typeof value !== "object") return false;
  const candidate = value as Command;
  return (
    typeof candidate.parseAsync === "function" &&
    typeof candidate.addCommand === "function" &&
    typeof candidate.name === "function"
  );
}

/**
 * @description Checks whether a value is a Commander command compatible with the CLI.
 * @summary First verifies the basic command shape with {@link isCommandInstance}, then
 * requires every help-grouping method in {@link COMMAND_COMPATIBILITY_METHODS}
 * (`helpGroup`, `commandsGroup`, and `optionsGroup`, introduced in commander >= 14)
 * to be a function. Foreign command instances from older commander majors, such as
 * commander@13, pass the basic shape check but lack these methods and would crash
 * commander@15 help rendering via `sub.helpGroup()`, so the loader skips them.
 * @param {unknown} value - Value to test.
 * @returns {boolean} `true` when the value is a command instance from a compatible commander major.
 * @function isCompatibleCommandInstance
 * @example
 * const compatible = isCompatibleCommandInstance(module);
 * @memberOf module:CLI
 */
export function isCompatibleCommandInstance(value: unknown): value is Command {
  if (!isCommandInstance(value)) return false;
  const candidate = value as unknown as Record<string, unknown>;
  return COMMAND_COMPATIBILITY_METHODS.every(
    (method) => typeof candidate[method] === "function"
  );
}
