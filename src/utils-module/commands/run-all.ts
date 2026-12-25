import { Command } from "commander";
import { RunAllCommand } from "@decaf-ts/utils";
import { createForwardedCommand } from "../../utils/command-forwarder";

/**
 * @description Creates the `utils run-all` command.
 * @summary Forwards the declarative `RunAllCommand.definition` to a lazily constructed
 * {@link RunAllCommand}.
 * @returns {Command} The configured Commander command.
 * @function runAllCommand
 * @example
 * const command = runAllCommand();
 * @memberOf module:CLI
 */
export default function runAllCommand(): Command {
  return createForwardedCommand(
    RunAllCommand.definition,
    () => new RunAllCommand()
  );
}
