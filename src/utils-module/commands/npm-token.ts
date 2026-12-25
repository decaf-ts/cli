import { Command } from "commander";
import { NpmTokenCommand } from "@decaf-ts/utils";
import { createForwardedCommand } from "../../utils/command-forwarder";

/**
 * @description Creates the `utils npm-token` command.
 * @summary Forwards the declarative `NpmTokenCommand.definition` to a lazily constructed
 * {@link NpmTokenCommand}.
 * @returns {Command} The configured Commander command.
 * @function npmTokenCommand
 * @example
 * const command = npmTokenCommand();
 * @memberOf module:CLI
 */
export default function npmTokenCommand(): Command {
  return createForwardedCommand(
    NpmTokenCommand.definition,
    () => new NpmTokenCommand()
  );
}
