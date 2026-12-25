import { Command } from "commander";
import { BuildDocsCommand } from "@decaf-ts/utils";
import { createForwardedCommand } from "../../utils/command-forwarder";

/**
 * @description Creates the `utils build-docs` command.
 * @summary Forwards the declarative `BuildDocsCommand.definition` to a lazily constructed
 * {@link BuildDocsCommand}.
 * @returns {Command} The configured Commander command.
 * @function buildDocsCommand
 * @example
 * const command = buildDocsCommand();
 * @memberOf module:CLI
 */
export default function buildDocsCommand(): Command {
  return createForwardedCommand(
    BuildDocsCommand.definition,
    () => new BuildDocsCommand()
  );
}
