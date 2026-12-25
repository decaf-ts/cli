import fs from "fs";
import path from "path";
import { Logger } from "@decaf-ts/logging";
import { readSlogans } from "./slogans";
import { getSiblingPackageRoots } from "./module-discovery";

/**
 * @class SloganPool
 * @description Collects and selects CLI slogans for modules and the workspace.
 * @summary Stores per-module slogans and lazily gathers global slogans from the module
 * root, the host path, installed `@decaf-ts` scope packages, and sibling packages.
 * Selection prefers the priority module's slogans while keeping other slogans in the mix.
 * @param {string} rootPath - CLI package root directory.
 * @param {string} basePath - Host base path (absolute or relative to `rootPath`) used when scanning.
 * @param {Logger} log - Logger passed to slogan discovery.
 * @example
 * import { Logging } from "@decaf-ts/logging";
 * const pool = new SloganPool(process.cwd(), "./src", Logging.get());
 * const slogan = pool.getSlogan("utils");
 * @memberOf module:CLI
 */
export class SloganPool {
  private moduleSlogans: Record<string, string[]> = {};
  private globalSlogans: string[] = [];

  constructor(
    private readonly rootPath: string,
    private readonly basePath: string,
    private readonly log: Logger
  ) {}

  /**
   * @description Registers slogans for a named module.
   * @summary Extracts non-empty slogan strings from the records and stores them under the
   * module name when at least one slogan is present.
   * @param {string} name - Module name key.
   * @param {Object[]} [records] - Slogan records loaded from a module (each with a `Slogan` string).
   * @returns {void}
   * @example
   * pool.setModuleSlogans("utils", [{ Slogan: "Brewed utilities." }]);
   */
  setModuleSlogans(name: string, records?: { Slogan: string }[]): void {
    const strings = this.extractSloganStrings(records);
    if (strings.length) {
      this.moduleSlogans[name] = strings;
    }
  }

  /**
   * @description Selects a slogan, prioritizing the given module.
   * @summary Lazily gathers global slogans, then chooses between the priority module's
   * slogans and all other slogans. When both exist it builds a balanced pool so the
   * priority module appears equally often; when only one side exists it picks from that
   * side. Falls back to the default Decaf slogan when nothing is available.
   * @param {string} [priorityModule] - Module name whose slogans should be preferred.
   * @returns {string} The selected slogan.
   * @example
   * const slogan = pool.getSlogan("core");
   */
  getSlogan(priorityModule?: string): string {
    this.ensureGlobalSlogans();
    const priority = priorityModule
      ? this.moduleSlogans[priorityModule] || []
      : [];
    const others = this.otherSlogans(priorityModule);

    if (!priority.length && !others.length) {
      return "Decaf: strongly brewed TypeScript.";
    }

    if (!priority.length) {
      return others[Math.floor(Math.random() * others.length)];
    }

    if (!others.length) {
      return priority[Math.floor(Math.random() * priority.length)];
    }

    const pool = this.buildBalancedSloganPool(priority, others);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /**
   * @description Collects slogans from every module other than the priority module.
   * @summary Combines global slogans with the slogans of all other registered modules.
   * @param {string} [priorityModule] - Module name to exclude.
   * @returns {string[]} Slogans available outside the priority module.
   */
  private otherSlogans(priorityModule?: string): string[] {
    const modules = Object.entries(this.moduleSlogans)
      .filter(([name]) => name !== priorityModule)
      .flatMap(([, slogans]) => slogans);
    if (this.globalSlogans.length === 0 && modules.length === 0) {
      return [];
    }
    return [...this.globalSlogans, ...modules];
  }

  /**
   * @description Builds a balanced pool from priority and other slogans.
   * @summary Repeats each list to the length of the longer list and interleaves the two so
   * both sides are equally represented in random selection.
   * @param {string[]} primary - Priority module slogans.
   * @param {string[]} secondary - Slogans from other sources.
   * @returns {string[]} The balanced slogan pool.
   */
  private buildBalancedSloganPool(
    primary: string[],
    secondary: string[]
  ): string[] {
    const targetLength = Math.max(primary.length, secondary.length);
    const primaryBucket = this.repeatToLength(primary, targetLength);
    const secondaryBucket = this.repeatToLength(secondary, targetLength);
    const result: string[] = [];
    for (let i = 0; i < targetLength; i++) {
      result.push(primaryBucket[i]);
      result.push(secondaryBucket[i]);
    }
    return result;
  }

  /**
   * @description Repeats the values cyclically to the requested length.
   * @summary Returns an empty list when there are no values or the target length is
   * non-positive; otherwise cycles through the values until `targetLength` items are produced.
   * @param {string[]} values - Values to repeat.
   * @param {number} targetLength - Desired output length.
   * @returns {string[]} The repeated values.
   */
  private repeatToLength(values: string[], targetLength: number): string[] {
    if (!values.length || targetLength <= 0) return [];
    return Array.from({ length: targetLength }, (_, index) => {
      return values[index % values.length];
    });
  }

  /**
   * @description Lazily discovers global slogans from the workspace and installed packages.
   * @summary Scans the module root and host path, their `node_modules/@decaf-ts` scope
   * packages, and sibling packages, caching the collected slogans for later selections.
   * @returns {void}
   */
  private ensureGlobalSlogans() {
    if (this.globalSlogans.length > 0) return;
    const log = this.log.for(this.ensureGlobalSlogans);
    const gathered: string[] = [];

    const basePaths = [this.rootPath];
    const hostPath = path.resolve(this.rootPath, this.basePath);
    if (hostPath !== this.rootPath) {
      basePaths.push(hostPath);
    }

    for (const candidate of basePaths) {
      this.collectSlogansFromPath(log, candidate, gathered);
      this.collectSlogansFromScope(log, candidate, gathered);
    }

    this.collectSlogansFromSiblingPackages(log, gathered);

    this.globalSlogans = gathered;
  }

  /**
   * @description Appends slogans read from a single base path.
   * @summary Reads slogan records via `readSlogans` and appends each non-empty trimmed
   * slogan; read failures are ignored because the reader already logs them.
   * @param {any} log - Logger passed to the slogan reader.
   * @param {string} basePath - Path whose workdocs slogan file should be read.
   * @param {string[]} accumulator - Array receiving discovered slogans.
   * @returns {void}
   */
  private collectSlogansFromPath(
    log: any,
    basePath: string,
    accumulator: string[]
  ) {
    try {
      const records = readSlogans(log, basePath);
      if (!records) return;
      for (const entry of records) {
        if (entry && typeof entry.Slogan === "string" && entry.Slogan.trim()) {
          accumulator.push(entry.Slogan.trim());
        }
      }
    } catch {
      // readSlogans already logs issues
    }
  }

  /**
   * @description Appends slogans from `@decaf-ts` packages under a base path.
   * @summary Iterates directory entries in `<basePath>/node_modules/@decaf-ts` and collects
   * slogans from each package directory, ignoring missing or inaccessible paths.
   * @param {Logger} log - Logger passed to the slogan reader.
   * @param {string} basePath - Path whose scoped `node_modules` should be scanned.
   * @param {string[]} accumulator - Array receiving discovered slogans.
   * @returns {void}
   */
  private collectSlogansFromScope(
    log: Logger,
    basePath: string,
    accumulator: string[]
  ) {
    const scopeDir = path.join(basePath, "node_modules", "@decaf-ts");
    try {
      if (!fs.existsSync(scopeDir) || !fs.statSync(scopeDir).isDirectory()) {
        return;
      }
      const pkgs = fs.readdirSync(scopeDir);
      for (const pkg of pkgs) {
        const candidate = path.join(scopeDir, pkg);
        try {
          if (
            !fs.existsSync(candidate) ||
            !fs.statSync(candidate).isDirectory()
          ) {
            continue;
          }
          this.collectSlogansFromPath(log, candidate, accumulator);
        } catch {
          // ignore individual package errors
        }
      }
    } catch {
      // ignore scope directory errors
    }
  }

  /**
   * @description Appends slogans from sibling packages.
   * @summary Collects slogans from every sibling package root returned by
   * {@link getSiblingPackageRoots}.
   * @param {Logger} log - Logger passed to the slogan reader.
   * @param {string[]} accumulator - Array receiving discovered slogans.
   * @returns {void}
   */
  private collectSlogansFromSiblingPackages(
    log: Logger,
    accumulator: string[]
  ) {
    const siblings = getSiblingPackageRoots(this.rootPath);
    for (const sibling of siblings) {
      this.collectSlogansFromPath(log, sibling, accumulator);
    }
  }

  /**
   * @description Extracts non-empty trimmed slogan strings from records.
   * @summary Maps each record to its trimmed `Slogan` value and drops blank entries.
   * @param {Object[]} [records] - Slogan records (each with a `Slogan` string).
   * @returns {string[]} The non-empty slogan strings.
   */
  private extractSloganStrings(records?: { Slogan: string }[]): string[] {
    if (!records || !records.length) return [];
    return records
      .map((entry) => (entry && entry.Slogan ? entry.Slogan.trim() : ""))
      .filter((value) => value.length > 0);
  }
}
