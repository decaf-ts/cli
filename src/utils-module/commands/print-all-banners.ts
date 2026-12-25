import { Command } from "commander";
import {
  CommandDefinition,
  withCommonOptions,
} from "@decaf-ts/utils";
import { printAllBanners } from "../../banners";
import { readSlogans } from "../../slogans";
import { getCmdLogger } from "../../logging";
import { createForwardedCommand } from "../../utils/command-forwarder";

const definition: CommandDefinition = withCommonOptions({
  name: "print-all-banners",
  description: "prints every available CLI banner layout in sequence",
  options: [],
});

/**
 * @description Creates the `utils print-all-banners` command.
 * @summary Builds a command that reads slogans from the current working directory and prints
 * every available banner layout using those slogans.
 * @returns {Command} The configured Commander command.
 * @function printAllBannersCommand
 * @example
 * const command = printAllBannersCommand();
 * @memberOf module:CLI
 */
export default function printAllBannersCommand(): Command {
  return createForwardedCommand(definition, () => ({}), {
    action: async (_values, invoker) => {
      const log = getCmdLogger(invoker);
      const slogans = readSlogans(log, process.cwd()) || [];
      const availableSlogans = slogans
        .map((entry) => entry?.Slogan?.trim())
        .filter((slogan): slogan is string => Boolean(slogan));

      printAllBanners(availableSlogans);
    },
  });
}
