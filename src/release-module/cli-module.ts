import { Command } from "commander";
import {
  ReleaseChainCommand,
  ReleaseChainDispatchCommand,
} from "@decaf-ts/utils";
import { createForwardedCommand } from "../utils/command-forwarder";

/**
 * @description Creates the `release` CLI module command.
 * @summary Builds the `release` command group and registers forwarded `chain` and
 * `dispatch` subcommands backed by `ReleaseChainCommand` and
 * `ReleaseChainDispatchCommand`.
 * @returns {Command} The configured Commander command group for release chain tooling.
 * @function releaseModule
 * @example
 * const command = releaseModule();
 * @memberOf module:CLI
 */
export default function releaseModule(): Command {
  const release = new Command()
    .name("release")
    .description("Automate release chain propagation and workflow dispatches");

  release.addCommand(
    createForwardedCommand(
      ReleaseChainCommand.definition,
      () => new ReleaseChainCommand()
    )
  );

  release.addCommand(
    createForwardedCommand(
      ReleaseChainDispatchCommand.definition,
      () => new ReleaseChainDispatchCommand()
    )
  );

  return release;
}
