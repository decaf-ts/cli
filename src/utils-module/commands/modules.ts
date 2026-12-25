import { Command } from "commander";
import { ModulesCommand } from "@decaf-ts/utils";
import { createForwardedCommand } from "../../utils/command-forwarder";

/**
 * @description Creates the `utils modules` command.
 * @summary Forwards the declarative `ModulesCommand.definition` to a lazily constructed
 * {@link ModulesCommand}.
 * @returns {Command} The configured Commander command.
 * @function modulesCommand
 * @example
 * const command = modulesCommand();
 * @memberOf module:CLI
 */
export default function modulesCommand(): Command {
  return createForwardedCommand(
    ModulesCommand.definition,
    () => new ModulesCommand()
  );
}
