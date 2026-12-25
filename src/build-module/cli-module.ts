import { Command } from "commander";
import { BuildScripts } from "@decaf-ts/utils";
import { createForwardedCommand } from "../utils/command-forwarder";

/**
 * @description Creates the `build` CLI module command.
 * @summary Forwards the declarative `BuildScripts.definition` command and its options to a
 * lazily constructed {@link BuildScripts} instance.
 * @returns {Command} The configured Commander command for build scripts.
 * @function buildModule
 * @example
 * const command = buildModule();
 * @memberOf module:CLI
 */
export default function buildModule(): Command {
  return createForwardedCommand(
    BuildScripts.definition,
    () => new BuildScripts()
  );
}
