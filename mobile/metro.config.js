const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// The rules of habits, rewards, blocks and groups are shared with the web app.
const core = path.resolve(__dirname, "../web/src/core");
config.watchFolders = [...(config.watchFolders ?? []), core];

// Those files live outside this folder, so their packages are looked up from here.
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  const next = resolve ?? context.resolveRequest;
  const shared = context.originModulePath.startsWith(core) && !name.startsWith(".");
  return next(shared ? { ...context, originModulePath: path.join(__dirname, "package.json") } : context, name, platform);
};

module.exports = config;
