import { Command } from "commander";
import { TagReleaseCommand } from "@decaf-ts/utils";
import { createForwardedCommand } from "../../utils/command-forwarder";

/**
 * @description Creates the `utils tag-release` command.
 * @summary Forwards the declarative `TagReleaseCommand.definition` to a lazily constructed
 * {@link TagReleaseCommand}.
 * @returns {Command} The configured Commander command.
 * @function tagReleaseCommand
 * @example
 * const command = tagReleaseCommand();
 * @memberOf module:CLI
 */
export default function tagReleaseCommand(): Command {
  return createForwardedCommand(
    TagReleaseCommand.definition,
    () => new TagReleaseCommand()
  );
}
