import { Command } from "commander";
import {
  CommandDefinition,
  CommandOptionDefinition,
  DefaultCommandValues,
  VERSION as UtilsVersion,
} from "@decaf-ts/utils";
import { getCmdLogger } from "../logging";

/**
 * @description Internal specification used to read a Commander option into a value map.
 * @summary Describes the Commander option name, the rendered flag, its value type, whether
 * explicit `false` values are preserved, and the target key in the forwarded values object.
 * @typedef {Object} OptionSpec
 * @property {string} name - Commander option name populated by `command.opts()`.
 * @property {string} flag - Flag specification rendered for the option.
 * @property {"boolean" | "string" | "string[]"} type - Value type of the option.
 * @property {boolean} [allowFalse] - Preserve explicit `false` for boolean options when set.
 * @property {string} [targetName] - Target value key when it differs from `name`.
 * @memberOf module:CLI
 */
export type OptionSpec = {
  name: string;
  flag: string;
  type: "boolean" | "string" | "string[]";
  allowFalse?: boolean;
  targetName?: string;
};

type ForwardedCommandExtraValues = (
  values: Record<string, unknown>,
  command: Command
) => Record<string, unknown>;

/**
 * @description Behavioral overrides for a forwarded CLI command.
 * @summary Allows adding extra values (statically or computed from parsed values) and
 * replacing the default forwarding with a custom action.
 * @typedef {Object} ForwardedCommandOptions
 * @property {Record<string, unknown> | ForwardedCommandExtraValues} [extraValues] - Additional values merged into the forwarded payload.
 * @property {function(Record<string, unknown>, Command): (void | Promise<void>)} [action] - Custom action; replaces the default delegation to the `utils` command.
 * @memberOf module:CLI
 */
export type ForwardedCommandOptions = {
  extraValues?:
    | Record<string, unknown>
    | ForwardedCommandExtraValues;
  action?: (
    values: Record<string, unknown>,
    command: Command
  ) => Promise<void> | void;
};

type UtilsCommandInstance = {
  constructor: { name: string };
  executeWith?: (
    values: Record<string, unknown>,
    options?: {
      showBanner?: boolean;
      version?: string | (() => string);
      help?: () => void | Promise<void>;
    }
  ) => Promise<unknown>;
  run?: (values: Record<string, unknown>) => Promise<unknown>;
};

/**
 * @description Parses an optional boolean flag value.
 * @summary Treats an omitted value as `true`, returns `false` for `false`, `0`, or `no`
 * (case-insensitive), and `true` for any other value.
 * @param {string} [value] - Optional raw flag value provided on the command line.
 * @returns {boolean} The parsed boolean value.
 * @function parseOptionalBoolean
 * @example
 * parseOptionalBoolean(); // true
 * parseOptionalBoolean("false"); // false
 * @memberOf module:CLI
 */
export function parseOptionalBoolean(value?: string): boolean {
  if (value === undefined) return true;
  return !/^(false|0|no)$/i.test(value.toString());
}

/**
 * @description Reads Commander option values into a plain value map.
 * @summary Extracts only the options described by `specs`, mapping Commander option names
 * to their target keys and omitting unset values. Boolean options are included when `true`
 * (or `false` when `allowFalse` is set), strings only when non-empty, and string arrays
 * after trimming and removing empty entries.
 * @param {Command} command - Commander command whose `opts()` are read.
 * @param {OptionSpec[]} specs - Option specifications describing values to extract.
 * @returns {Record<string, unknown>} The extracted option values keyed by target name.
 * @function buildValueMap
 * @example
 * const values = buildValueMap(command, optionSpecsFor(definitions));
 * @memberOf module:CLI
 */
export function buildValueMap(
  command: Command,
  specs: OptionSpec[]
): Record<string, unknown> {
  const opts = command.opts() as Record<string, unknown>;
  return specs.reduce((acc, spec) => {
    const value = opts[spec.name];
    const key = spec.targetName ?? spec.name;
    if (spec.type === "boolean") {
      if (value === true || (spec.allowFalse && value === false)) {
        acc[key] = value;
      }
    } else if (
      spec.type === "string" &&
      typeof value === "string" &&
      value.length > 0
    ) {
      acc[key] = value;
    } else if (spec.type === "string[]" && Array.isArray(value)) {
      const normalized = value
        .map((item) => `${item}`.trim())
        .filter(Boolean);
      if (normalized.length > 0) acc[key] = normalized;
    }
    return acc;
  }, {} as Record<string, unknown>);
}

/**
 * @description Builds option specs from declarative option definitions.
 * @summary Maps each `CommandOptionDefinition` to an {@link OptionSpec}, using `answerKey`
 * as the target value key when present.
 * @param {CommandOptionDefinition[]} definitions - Declarative option definitions.
 * @returns {OptionSpec[]} The corresponding option specs.
 * @function optionSpecsFor
 * @example
 * const specs = optionSpecsFor(definition.options);
 * @memberOf module:CLI
 */
export function optionSpecsFor(
  definitions: CommandOptionDefinition[]
): OptionSpec[] {
  return definitions.map((definition) => ({
    name: definition.name,
    flag: definition.flag,
    type: definition.type,
    allowFalse: definition.allowFalse,
    targetName: definition.answerKey,
  }));
}

/**
 * @description Registers declarative option definitions on a Commander command.
 * @summary Adds each option to `command`, using {@link parseOptionalBoolean} coercion for
 * options with `optionalValue`, applying `defaultValue` when present, and otherwise
 * registering a plain flag.
 * @param {Command} command - Commander command to configure.
 * @param {CommandOptionDefinition[]} definitions - Declarative option definitions to add.
 * @returns {Command} The same command instance for chaining.
 * @function applyCommandOptions
 * @example
 * applyCommandOptions(new Command(), definition.options);
 * @memberOf module:CLI
 */
export function applyCommandOptions(
  command: Command,
  definitions: CommandOptionDefinition[]
): Command {
  for (const definition of definitions) {
    if (definition.optionalValue) {
      command.option(
        definition.flag,
        definition.description,
        parseOptionalBoolean,
        definition.defaultValue as any
      );
    } else if (definition.defaultValue !== undefined) {
      command.option(
        definition.flag,
        definition.description,
        definition.defaultValue as any
      );
    } else {
      command.option(definition.flag, definition.description);
    }
  }
  return command;
}

/**
 * @description Applies a declarative command definition to a Commander command.
 * @summary Sets the command name and description, registers aliases, applies the option
 * definitions via {@link applyCommandOptions}, and appends `helpAfter` text to the help
 * epilogue.
 * @param {Command} command - Commander command to configure.
 * @param {CommandDefinition} definition - Declarative command definition.
 * @returns {Command} The same command instance for chaining.
 * @function applyCommandDefinition
 * @example
 * applyCommandDefinition(new Command(), CREDENTIALS_GROUP_DEFINITION);
 * @memberOf module:CLI
 */
export function applyCommandDefinition(
  command: Command,
  definition: CommandDefinition
): Command {
  command.name(definition.name);
  command.description(definition.description);
  for (const alias of definition.aliases ?? []) {
    command.alias(alias);
  }
  applyCommandOptions(command, definition.options);
  if (definition.helpAfter) {
    command.addHelpText("after", definition.helpAfter);
  }
  return command;
}

/**
 * @description Creates a Commander command that forwards to a `utils` command.
 * @summary Applies the declarative definition, reads parsed option values into a value map,
 * merges any `extraValues`, and either runs the configured custom `action` or delegates to
 * the `utils` command instance produced by `factory` via {@link runUtilsCommand}.
 * @param {CommandDefinition} definition - Declarative command definition (including shared options).
 * @param {function(): object} factory - Lazily constructs the underlying `utils` command instance.
 * @param {ForwardedCommandOptions} [options={}] - Optional value overrides and custom action.
 * @returns {Command} The configured Commander command.
 * @function createForwardedCommand
 * @example
 * const command = createForwardedCommand(
 *   BuildScripts.definition,
 *   () => new BuildScripts()
 * );
 * @memberOf module:CLI
 */
export function createForwardedCommand(
  definition: CommandDefinition,
  factory: () => object,
  options: ForwardedCommandOptions = {}
): Command {
  const command = applyCommandDefinition(new Command(), definition);
  const specs = optionSpecsFor(definition.options);
  command.action(async function (this: Command) {
    const values = buildValueMap(this, specs);
    const extra =
      typeof options.extraValues === "function"
        ? options.extraValues(values, this)
        : options.extraValues;
    if (extra) {
      Object.assign(values, extra);
    }
    if (options.action) {
      await options.action(values, this);
      return;
    }
    await runUtilsCommand(factory(), values, this);
  });
  return command;
}

/**
 * @description Executes a `utils` command from the `decaf` CLI bridge.
 * @summary Merges `DefaultCommandValues` with the forwarded values. When the command exposes
 * `executeWith`, it delegates through it with banner, version, and help overrides; otherwise
 * it preserves the legacy path, handling `help` and `version` flags before calling `run`.
 * @param {object} utilsCommand - Underlying `utils` command instance to execute.
 * @param {Record<string, unknown>} values - Forwarded option values.
 * @param {Command} invoker - Commander command that invoked the bridge (used for help output and logging).
 * @returns {Promise<void>} A promise that resolves when the command finishes executing.
 * @throws {Error} When a legacy command exposes neither `executeWith` nor a `run` method.
 * @function runUtilsCommand
 * @example
 * await runUtilsCommand(new BuildScripts(), values, command);
 * @memberOf module:CLI
 */
export async function runUtilsCommand(
  utilsCommand: object,
  values: Record<string, unknown>,
  invoker: Command
): Promise<void> {
  const log = getCmdLogger(invoker);
  const payload = Object.assign({}, DefaultCommandValues, values);
  const command = utilsCommand as unknown as UtilsCommandInstance;
  log.debug(
    `Executing ${utilsCommand.constructor.name} command via decaf CLI bridge`
  );
  if (typeof command.executeWith === "function") {
    await command.executeWith(payload, {
      showBanner: values.banner === true,
      version: UtilsVersion,
      help: () => console.log(invoker.helpInformation()),
    });
    return;
  }
  const runMethod = (utilsCommand as Record<string, unknown>)["run"];
  if (typeof runMethod !== "function") {
    throw new Error("Provided utils command does not expose a run method");
  }
  if ((payload as Record<string, unknown>).help === true) {
    console.log(invoker.helpInformation());
    return;
  }
  if ((payload as Record<string, unknown>).version === true) {
    console.log(UtilsVersion);
    return;
  }
  await (runMethod as UtilsCommandInstance["run"])!.call(
    utilsCommand,
    payload
  );
}
