import { Command } from "commander";
import {
  CREDENTIALS_GROUP_DEFINITION,
  CREDENTIALS_SUBCOMMAND_DEFINITIONS,
  CredentialsCommand,
} from "@decaf-ts/utils";
import {
  applyCommandDefinition,
  createForwardedCommand,
} from "../../utils/command-forwarder";

const ACTION_BY_SUBCOMMAND: Record<string, string> = {
  get: "get",
  store: "store",
  setup: "setup",
  "git-helper": "git-helper",
};

/**
 * @description Creates the `utils credentials` command group.
 * @summary Applies `CREDENTIALS_GROUP_DEFINITION` to a Commander command and registers one
 * forwarded subcommand per entry in `CREDENTIALS_SUBCOMMAND_DEFINITIONS`, passing the
 * resolved `action` value (`get`, `store`, `setup`, or `git-helper`) to `CredentialsCommand`.
 * @returns {Command} The configured Commander command group.
 * @function credentialsCommand
 * @example
 * const command = credentialsCommand();
 * @memberOf module:CLI
 */
export default function credentialsCommand(): Command {
  const credentials = applyCommandDefinition(
    new Command(),
    CREDENTIALS_GROUP_DEFINITION
  );

  for (const [name, definition] of Object.entries(
    CREDENTIALS_SUBCOMMAND_DEFINITIONS
  )) {
    credentials.addCommand(
      createForwardedCommand(definition, () => new CredentialsCommand(), {
        extraValues: { action: ACTION_BY_SUBCOMMAND[name] },
      })
    );
  }

  return credentials;
}
