import { Command } from "commander";
import fs from "fs";
import path from "path";
import { Metadata } from "@decaf-ts/decoration";
import {
  CommandDefinition,
  withCommonOptions,
} from "@decaf-ts/utils";
import { getCmdLogger } from "../../logging";
import { createForwardedCommand } from "../../utils/command-forwarder";

const definition: CommandDefinition = withCommonOptions({
  name: "libraries",
  description: "outputs the installed decaf-ts libraries and their versions",
  options: [
    {
      name: "format",
      flag: "--format [String]",
      description: "additional output formats (json, raw)",
      type: "string",
    },
  ],
});

/**
 * @description Creates the `utils libraries` command.
 * @summary Builds a command that lists the installed decaf-ts libraries and versions from
 * `Metadata.libraries()`, output as log lines (default), pretty JSON (`--format json`), or
 * `name: version` lines (`--format raw`).
 * @returns {Command} The configured Commander command.
 * @function librariesCommand
 * @example
 * const command = librariesCommand();
 * @memberOf module:CLI
 */
export default function librariesCommand(): Command {
  return createForwardedCommand(definition, () => ({}), {
    action: async (values, invoker) => {
      const pkg = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), "package.json"), "utf-8")
      );
      const version = pkg.version;
      const log = getCmdLogger(invoker);
      log.debug(
        `running with options: ${JSON.stringify(values)} for ${pkg.name} version ${version}`
      );
      const format = values.format as string | undefined;
      const libs = Metadata.libraries();
      switch (format) {
        case "json":
          console.log(JSON.stringify(libs, null, 2));
          break;
        case "raw":
          Object.entries(libs).forEach(([key, value]) =>
            console.log(`${key}: ${value}`)
          );
          break;
        default:
          Object.entries(libs).forEach(([key, value]) =>
            log.info(`${key}: ${value}`)
          );
      }
    },
  });
}
