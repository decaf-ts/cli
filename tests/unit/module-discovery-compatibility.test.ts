import { it } from "@decaf-ts/for-testing";
import { Command } from "commander";
import {
  isCommandInstance,
  isCompatibleCommandInstance,
} from "../../src/module-discovery";

const basicCommandShape = () => ({
  parseAsync: jest.fn(() => Promise.resolve()),
  addCommand: jest.fn(),
  name: () => "candidate",
});

const compatibleCommandShape = () => ({
  ...basicCommandShape(),
  helpGroup: jest.fn(),
  commandsGroup: jest.fn(),
  optionsGroup: jest.fn(),
});

describe("isCompatibleCommandInstance", () => {
  it("accepts cli's own commander@15 Command instance", () => {
    const command = new Command();
    expect(isCommandInstance(command)).toBe(true);
    expect(isCompatibleCommandInstance(command)).toBe(true);
  });

  it("accepts a command-shaped object exposing all compatibility methods", () => {
    expect(isCompatibleCommandInstance(compatibleCommandShape())).toBe(true);
  });

  it.each(["helpGroup", "commandsGroup", "optionsGroup"])(
    "rejects a command-shaped object missing %s",
    (method) => {
      const candidate = compatibleCommandShape() as Record<string, unknown>;
      delete candidate[method];
      expect(isCommandInstance(candidate)).toBe(true);
      expect(isCompatibleCommandInstance(candidate)).toBe(false);
    }
  );

  it.each(["helpGroup", "commandsGroup", "optionsGroup"])(
    "rejects a command-shaped object whose %s is not a function",
    (method) => {
      const candidate = compatibleCommandShape() as Record<string, unknown>;
      candidate[method] = `${method}-is-not-callable`;
      expect(isCommandInstance(candidate)).toBe(true);
      expect(isCompatibleCommandInstance(candidate)).toBe(false);
    }
  );

  it("rejects the basic command shape when commander@15 help groups are absent", () => {
    const candidate = basicCommandShape();
    expect(isCommandInstance(candidate)).toBe(true);
    expect(isCompatibleCommandInstance(candidate)).toBe(false);
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["a string", "command"],
    ["a number", 1],
    ["an array", []],
    ["a plain object", { name: "not-a-command" }],
  ])("rejects non-command value: %s", (_label, value) => {
    expect(isCompatibleCommandInstance(value)).toBe(false);
  });
});
