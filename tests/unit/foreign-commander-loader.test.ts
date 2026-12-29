import { it } from "@decaf-ts/for-testing";
import SpyInstance = jest.SpyInstance;
import * as path from "path";
import { CliWrapper } from "../../src";
import { CLI_FILE_NAME } from "../../src/constants";

const INCOMPATIBLE_COMMAND_NAME = "foreignCommander";
const FIXTURE_BASE_PATH = "tests/unit/__fixtures__/incompatible-commander";

const exitMock = jest.fn();
const originalExit = process.exit;
// override only process.exit so commander's help exit does not terminate jest
(process as any).exit = exitMock;

describe("CliWrapper foreign commander compatibility", () => {
  afterAll(() => {
    (process as any).exit = originalExit;
  });

  const projectRoot = path.resolve(__dirname, "../..");
  const incompatibleRoot = path.join(
    projectRoot,
    "tests/unit/__fixtures__/incompatible-commander"
  );
  const fixtureFile = path.join(incompatibleRoot, `${CLI_FILE_NAME}.cjs`);

  it("discovers the incompatible commander fixture module", () => {
    const cli = new CliWrapper(FIXTURE_BASE_PATH);
    expect(cli["crawl"](incompatibleRoot)).toEqual(
      expect.arrayContaining([fixtureFile])
    );
  });

  it("skips the incompatible foreign commander module during load", async () => {
    const cli = new CliWrapper(FIXTURE_BASE_PATH);
    await expect(cli["load"](fixtureFile)).resolves.toBeUndefined();
    expect(cli["modules"][INCOMPATIBLE_COMMAND_NAME]).toBeUndefined();
  });

  it("does not register or attach the incompatible command during boot", async () => {
    const cli = new CliWrapper(FIXTURE_BASE_PATH);
    await cli["boot"]();

    expect(cli["modules"][INCOMPATIBLE_COMMAND_NAME]).toBeUndefined();
    expect(Object.keys(cli["modules"])).not.toContain(INCOMPATIBLE_COMMAND_NAME);

    const attachedNames = (cli["command"] as any).commands.map((cmd: any) =>
      typeof cmd.name === "function" ? cmd.name() : undefined
    );
    expect(attachedNames).not.toContain(INCOMPATIBLE_COMMAND_NAME);
    expect(attachedNames).toEqual(
      expect.arrayContaining(["build", "release", "utils"])
    );

    expect(Object.keys(cli["modules"])).toEqual(
      expect.arrayContaining(["buildModule", "releaseModule", "utils"])
    );
  });

  it("renders global help when the incompatible fixture is discovered", async () => {
    const cli = new CliWrapper(FIXTURE_BASE_PATH);
    const output: string[] = [];
    const writeMock: SpyInstance<void, [str: string], any> = jest.spyOn(
      (cli["command"] as any)["_outputConfiguration"] as {
        writeOut: (str: string) => void;
      },
      "writeOut"
    );
    writeMock.mockImplementation((str: string) => {
      output.push(str);
    });

    try {
      let thrown: unknown;
      try {
        await cli.run(["node", "cli", "-h"]);
      } catch (e: unknown) {
        thrown = e;
      }

      expect(thrown).toBeUndefined();
      expect(writeMock).toHaveBeenCalled();
      const help = output.join("");
      expect(help).toContain("Usage: decaf [options] [command]");
      expect(help).not.toContain("sub.helpGroup is not a function");
      expect(help).not.toContain(INCOMPATIBLE_COMMAND_NAME);
    } finally {
      writeMock.mockRestore();
    }
  });
});
