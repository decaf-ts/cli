import { Command } from "commander";
import { NpmLinkCommand } from "@decaf-ts/utils";
import { createForwardedCommand } from "../../utils/command-forwarder";

/**
 * @description Creates the `utils npm-link` command.
 * @summary Forwards the declarative `NpmLinkCommand.definition` to a lazily constructed
 * {@link NpmLinkCommand}.
 * @returns {Command} The configured Commander command.
 * @function npmLinkCommand
 * @example
 * const command = npmLinkCommand();
 * @memberOf module:CLI
 */
export default function npmLinkCommand(): Command {
  return createForwardedCommand(
    NpmLinkCommand.definition,
    () => new NpmLinkCommand()
  );
}
