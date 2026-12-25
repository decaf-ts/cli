import { Command } from "commander";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { pathToFileURL } from "url";
import {
  Logging,
  Logger,
  LogLevel,
  LoggingConfig,
  LogParameterDescriptor,
} from "@decaf-ts/logging";
import { DecafCLieEnvironment } from "./environment";

/**
 * @description Default CLI log level.
 * @summary The fallback level (`info`) applied when no `--logLevel` override is provided.
 * @const DEFAULT_LOG_LEVEL
 * @memberOf module:CLI
 */
export const DEFAULT_LOG_LEVEL = LogLevel.info;
const DEFAULT_PATTERN =
  "{level} [{timestamp}] {app} {context} {separator} {message} {stack}";
const EFFECTIVE_FORMAT =
  typeof DecafCLieEnvironment.format === "string"
    ? DecafCLieEnvironment.format
    : Logging.getConfig().format;
const basePatternCandidate =
  typeof DecafCLieEnvironment.pattern === "string" &&
  DecafCLieEnvironment.pattern.includes("{")
    ? DecafCLieEnvironment.pattern
    : (Logging.getConfig().pattern ?? DEFAULT_PATTERN);
const PATTERN_WITH_PID = basePatternCandidate.includes("{pId}")
  ? basePatternCandidate
  : `${basePatternCandidate}{pId}`;

const pIdDescriptor: LogParameterDescriptor = {
  key: "pId",
  render(payload) {
    if (payload.config.logLevel === false) return undefined;
    return `, pid: ${process.pid.toString()}`;
  },
  style(rendered, payload) {
    return payload.applyTheme(rendered, "context");
  },
};

type LoggingTarget = {
  setConfig(config: Partial<LoggingConfig>): void;
  register(descriptor: LogParameterDescriptor): unknown;
};

type LoggingModuleResolution = {
  path: string;
  mode: "import" | "require";
};

type PackageManifest = {
  name?: string;
  type?: string;
  main?: string;
  exports?: unknown;
};

const LOGGING_PACKAGE = "@decaf-ts/logging";
const externalLoggingTargets = new Map<string, LoggingTarget>();
let configuredLevel: LogLevel = DEFAULT_LOG_LEVEL;

const registerProcessId = (
  target: Pick<LoggingTarget, "register">,
  source?: string
) => {
  try {
    target.register(pIdDescriptor);
  } catch (e: unknown) {
    throw new Error(
      source
        ? `Failed to register process ID logging parameter for ${source}: ${e}`
        : `Failed to register process ID logging parameter: ${e}`,
      { cause: e }
    );
  }
};

const applyLoggingToTarget = (target: LoggingTarget, level: LogLevel) => {
  target.setConfig({
    level,
    format: EFFECTIVE_FORMAT,
    pattern: PATTERN_WITH_PID,
  });
  registerProcessId(target);
};

const manifestExportTarget = (
  node: unknown,
  condition: "import" | "require"
): string | undefined => {
  if (typeof node === "string") return node;
  if (!node || typeof node !== "object") return undefined;
  const record = node as Record<string, unknown>;
  const selected = record[condition];
  if (typeof selected === "string") return selected;
  if (selected && typeof selected === "object") {
    const nested = selected as Record<string, unknown>;
    for (const key of [condition, "default", "node"]) {
      if (typeof nested[key] === "string") return nested[key] as string;
    }
  }
  if (typeof record.default === "string") return record.default;
  return undefined;
};

const findLoggingPackageRoot = (entryPath: string): string | undefined => {
  let current = path.dirname(entryPath);
  const root = path.parse(current).root;
  while (true) {
    const manifestPath = path.join(current, "package.json");
    if (fs.existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(
          fs.readFileSync(manifestPath, "utf8")
        ) as PackageManifest;
        if (manifest.name === LOGGING_PACKAGE) return current;
      } catch {
        // keep walking up
      }
    }
    if (current === root) break;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return undefined;
};

const resolveLoggingEntries = (
  moduleFilePath: string
): LoggingModuleResolution[] => {
  let requireEntry: string;
  let moduleRealPath: string;
  try {
    moduleRealPath = fs.realpathSync(moduleFilePath);
    requireEntry = createRequire(moduleRealPath).resolve(LOGGING_PACKAGE);
  } catch {
    return [];
  }

  const packageRoot = findLoggingPackageRoot(requireEntry);
  if (!packageRoot) {
    let real: string;
    try {
      real = fs.realpathSync(requireEntry);
    } catch {
      return [];
    }
    return [{ path: real, mode: "require" }];
  }

  let manifest: PackageManifest = {};
  try {
    manifest = JSON.parse(
      fs.readFileSync(path.join(packageRoot, "package.json"), "utf8")
    ) as PackageManifest;
  } catch {
    manifest = {};
  }

  const exportsRecord =
    manifest.exports &&
    typeof manifest.exports === "object" &&
    !Array.isArray(manifest.exports)
      ? (manifest.exports as Record<string, unknown>)
      : undefined;
  const rootExport =
    exportsRecord && "." in exportsRecord
      ? exportsRecord["."]
      : manifest.exports;
  const importRelative =
    manifestExportTarget(rootExport, "import") ??
    (!exportsRecord ? manifest.main : undefined);
  const requireRelative =
    manifestExportTarget(rootExport, "require") ??
    manifest.main ??
    requireEntry;

  const entries = new Map<string, "import" | "require">();
  const addEntry = (relative: string | undefined) => {
    if (!relative) return;
    const absolute = path.isAbsolute(relative)
      ? relative
      : path.resolve(packageRoot, relative);
    if (!fs.existsSync(absolute)) return;
    let real: string;
    try {
      real = fs.realpathSync(absolute);
    } catch {
      return;
    }
    const ext = path.extname(real).toLowerCase();
    const mode: "import" | "require" =
      ext === ".cjs"
        ? "require"
        : ext === ".mjs"
          ? "import"
          : manifest.type === "module"
            ? "import"
            : "require";
    entries.set(real, mode);
  };
  addEntry(requireRelative);
  addEntry(importRelative);

  return Array.from(entries.entries()).map(([entryPath, mode]) => ({
    path: entryPath,
    mode,
  }));
};

const loadLoggingTarget = async (
  moduleRealPath: string,
  entry: LoggingModuleResolution
): Promise<LoggingTarget | undefined> => {
  let loaded: unknown;
  try {
    if (entry.mode === "require") {
      loaded = createRequire(moduleRealPath)(entry.path);
    } else {
      loaded = await import(pathToFileURL(entry.path).href);
    }
  } catch {
    return undefined;
  }
  const record = loaded as Record<string, unknown> | undefined;
  if (!record) return undefined;
  const logging =
    record.Logging ??
    (record.default as Record<string, unknown> | undefined)?.Logging;
  if (
    !logging ||
    (typeof logging !== "object" && typeof logging !== "function")
  ) {
    return undefined;
  }
  const target = logging as unknown as LoggingTarget;
  if (
    typeof target.setConfig !== "function" ||
    typeof target.register !== "function"
  ) {
    return undefined;
  }
  return target;
};

export async function configureModuleLogging(
  moduleFilePath: string
): Promise<void> {
  const entries = resolveLoggingEntries(moduleFilePath);
  if (!entries.length) return;
  let moduleRealPath: string;
  try {
    moduleRealPath = fs.realpathSync(moduleFilePath);
  } catch {
    return;
  }
  for (const entry of entries) {
    const existing = externalLoggingTargets.get(entry.path);
    if (existing) {
      applyLoggingToTarget(existing, configuredLevel);
      continue;
    }
    const target = await loadLoggingTarget(moduleRealPath, entry);
    if (!target) continue;
    externalLoggingTargets.set(entry.path, target);
    applyLoggingToTarget(target, configuredLevel);
  }
}

/**
 * @description Applies the CLI logging level and format configuration.
 * @summary Configures the shared `@decaf-ts/logging` logger with the effective format,
 * the pattern extended with the process ID (`pId`), and the supplied log level.
 * @param {LogLevel} level - Log level to apply.
 * @returns {void}
 * @function applyLoggingConfig
 * @example
 * applyLoggingConfig(LogLevel.debug);
 * @memberOf module:CLI
 */
export const applyLoggingConfig = (level: LogLevel) => {
  configuredLevel = level;
  Logging.setConfig({
    level,
    format: EFFECTIVE_FORMAT,
    pattern: PATTERN_WITH_PID,
  });
  externalLoggingTargets.forEach((target) =>
    applyLoggingToTarget(target, level)
  );
};

/**
 * @description Resolves a CLI log level string into a {@link LogLevel}.
 * @summary Returns {@link DEFAULT_LOG_LEVEL} when none is given, matches the value
 * case-insensitively against known levels, and warns before falling back when unknown.
 * @param {string} [level] - Requested log level (for example `debug` or `silly`).
 * @returns {LogLevel} The resolved log level.
 * @function resolveLogLevel
 * @example
 * const level = resolveLogLevel("verbose");
 * @memberOf module:CLI
 */
export function resolveLogLevel(level?: string): LogLevel {
  if (!level) return DEFAULT_LOG_LEVEL;
  const normalized = level.toLowerCase();
  const options = Object.values(LogLevel) as string[];
  if (options.includes(normalized)) {
    return normalized as LogLevel;
  }
  console.warn(
    `Unknown log level "${level}" provided; falling back to ${DEFAULT_LOG_LEVEL}`
  );
  return DEFAULT_LOG_LEVEL;
}

registerProcessId(Logging);
applyLoggingConfig(DEFAULT_LOG_LEVEL);

/**
 * @description Builds a nested logger for a Commander command hierarchy.
 * @summary Walks from the command to its root parent, then derives a child logger per
 * command name so log context reflects the full command path.
 * @param {Command} cmd - The Commander command whose hierarchy names the logger context.
 * @returns {Logger} A logger scoped to the command hierarchy.
 * @function getCmdLogger
 * @example
 * const log = getCmdLogger(invoker);
 * @memberOf module:CLI
 */
export function getCmdLogger(cmd: Command) {
  const inheritance: any[] = [cmd];
  let parent = cmd.parent;
  while (parent) {
    inheritance.push(parent);
    parent = parent.parent;
  }
  const log = inheritance.reverse().reduce((accum: Logger, el) => {
    return accum.for(el.name);
  }, Logging.get());
  return log;
}
