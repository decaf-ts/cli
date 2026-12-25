import { Command } from "commander";
import fs from "fs";
import path from "path";
import { toENVFormat } from "@decaf-ts/logging";
import {
  CommandDefinition,
  withCommonOptions,
} from "@decaf-ts/utils";
import { CliWrapper } from "../../CliWrapper";
import { getCmdLogger } from "../../logging";
import { createForwardedCommand } from "../../utils/command-forwarder";

const definition: CommandDefinition = withCommonOptions({
  name: "environment-export",
  description:
    "outputs currently enforced environment along with it's description",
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
 * @description Creates the `utils environment-export` command.
 * @summary Builds a command that outputs the currently enforced CLI environment either as
 * nested log lines (default), pretty JSON (`--format json`), or flattened
 * `KEY=value` lines (`--format raw`).
 * @returns {Command} The configured Commander command.
 * @function environmentExportCommand
 * @example
 * const command = environmentExportCommand();
 * @memberOf module:CLI
 */
export default function environmentExportCommand(): Command {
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
      const env = CliWrapper.getEnv();
      const flatten = (accum: string[], obj: any, prefix = "") => {
        Object.entries(obj).forEach(([key, value]) => {
          const envKey = toENVFormat(key);
          const fullKey = prefix ? `${prefix}__${envKey}` : envKey;
          if (value && typeof value === "object" && !Array.isArray(value)) {
            flatten(accum, value, fullKey);
          } else {
            accum.push(`${fullKey}=${value}`);
          }
        });
      };
      switch (format) {
        case "json":
          console.log(JSON.stringify(env, null, 2));
          break;
        case "raw": {
          const str: string[] = [];
          flatten(str, env);
          console.log(str.join("\n"));
          break;
        }
        default: {
          const str: string[] = [];
          flatten(str, env);
          str.forEach((s) => log.info(s));
        }
      }
    },
  });
}
