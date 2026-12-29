// eslint-disable-next-line no-undef
module.exports = function foreignCommander() {
  const commandName = "foreignCommander";
  return {
    _name: commandName,
    _hidden: false,
    commands: [],
    options: [],
    name() {
      return commandName;
    },
    aliases() {
      return [];
    },
    parseAsync() {
      return Promise.resolve();
    },
    addCommand() {
      return this;
    },
    option() {
      return this;
    },
    hook() {
      return this;
    },
    _checkForBrokenPassThrough() {
      return undefined;
    },
  };
};
