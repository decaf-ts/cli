import { Command } from "commander";
import { BundleCommand } from "@decaf-ts/utils";
import { createForwardedCommand } from "../../utils/command-forwarder";

/**
 * @description Creates the `utils bundle` command.
 * @summary Forwards the declarative `BundleCommand.definition` to a lazily constructed
 * {@link BundleCommand}.
 * @returns {Command} The configured Commander command.
 * @function bundleCommand
 * @example
 * const command = bundleCommand();
 * @memberOf module:CLI
 */
export default function bundleCommand(): Command {
  return createForwardedCommand(
    BundleCommand.definition,
    () => new BundleCommand()
  );
}
