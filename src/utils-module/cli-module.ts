import { Command } from "commander";
import { defineCommand } from "@decaf-ts/utils";
import { applyCommandDefinition } from "../utils/command-forwarder";
import librariesCommand from "./commands/libraries";
import environmentExportCommand from "./commands/environment-export";
import printAllBannersCommand from "./commands/print-all-banners";
import modulesCommand from "./commands/modules";
import runAllCommand from "./commands/run-all";
import npmLinkCommand from "./commands/npm-link";
import npmTokenCommand from "./commands/npm-token";
import tagReleaseCommand from "./commands/tag-release";
import credentialsCommand from "./commands/credentials";
import bundleCommand from "./commands/bundle";
import buildDocsCommand from "./commands/build-docs";

const utilsDefinition = defineCommand({
  name: "utils",
  description: "utilitarian cli commands for the decaf-ts framework",
  options: [],
});

/**
 * @description Creates the `utils` CLI module command group.
 * @summary Builds the `utils` command group and registers every per-command module
 * (libraries, environment export, banners, module tooling, release, credentials, bundle,
 * and docs).
 * @returns {Command} The configured Commander command group for `utils` commands.
 * @function utils
 * @example
 * const command = utils();
 * @memberOf module:CLI
 */
export default function utils(): Command {
  const utilsCmd = applyCommandDefinition(new Command(), utilsDefinition);

  utilsCmd.addCommand(librariesCommand());
  utilsCmd.addCommand(environmentExportCommand());
  utilsCmd.addCommand(printAllBannersCommand());
  utilsCmd.addCommand(modulesCommand());
  utilsCmd.addCommand(runAllCommand());
  utilsCmd.addCommand(npmLinkCommand());
  utilsCmd.addCommand(npmTokenCommand());
  utilsCmd.addCommand(tagReleaseCommand());
  utilsCmd.addCommand(credentialsCommand());
  utilsCmd.addCommand(bundleCommand());
  utilsCmd.addCommand(buildDocsCommand());
  return utilsCmd;
}
