import "../chunks/rolldown-runtime.js";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
// src/server/lib/config.js
var LOOPBACK_HOST = "127.0.0.1";
var DEFAULT_PORT = 4317;
var APP_DIR_NAME = "agent-productivity";
var ConfigError = class extends Error {
	constructor(message) {
		super(message);
		this.name = "ConfigError";
	}
};
function defaultDataDir(platform, env, home) {
	if (platform === "darwin") return join(home, "Library", "Application Support", APP_DIR_NAME);
	const xdg = env["XDG_DATA_HOME"];
	return join(xdg && xdg.length > 0 ? xdg : join(home, ".local", "share"), APP_DIR_NAME);
}
function loadConfig(env = process.env, options = {}) {
	const host = env["AGENT_PRODUCTIVITY_HOST"];
	if (host !== void 0 && host !== "" && host !== "127.0.0.1") throw new ConfigError(`Agent Productivity HQ only listens on ${LOOPBACK_HOST}, so AGENT_PRODUCTIVITY_HOST="${host.slice(0, 80)}" is refused. Unset AGENT_PRODUCTIVITY_HOST.`);
	const rawPort = env["AGENT_PRODUCTIVITY_PORT"];
	let port = DEFAULT_PORT;
	if (rawPort !== void 0 && rawPort !== "") {
		port = Number(rawPort);
		if (!/^\d+$/.test(rawPort) || port < 1 || port > 65535) throw new ConfigError(`AGENT_PRODUCTIVITY_PORT must be a whole number from 1 to 65535, got "${rawPort.slice(0, 40)}".`);
	}
	const rawDir = env["AGENT_PRODUCTIVITY_DATA_DIR"];
	const dataDir = rawDir !== void 0 && rawDir !== "" ? resolve(rawDir) : defaultDataDir(options.platform ?? process.platform, env, options.home ?? homedir());
	return {
		host: LOOPBACK_HOST,
		port,
		dataDir,
		dbPath: join(dataDir, "agent-productivity.db"),
		logDir: join(dataDir, "logs"),
		lockPath: join(dataDir, "agent-productivity.lock"),
		staticDir: options.staticDir ?? resolve(globalThis.process.getBuiltinModule("node:path").join(import.meta.dirname, ""), "../../../dist/client")
	};
}
var baseUrl = (port) => `http://${LOOPBACK_HOST}:${port}`;
export { APP_DIR_NAME, ConfigError, DEFAULT_PORT, LOOPBACK_HOST, baseUrl, defaultDataDir, loadConfig };
