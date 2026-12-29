import "./chunks/rolldown-runtime.js";
import { childEnvironment } from "./lib/child-environment.js";
import { a as WorkReviewWorkerError, i as createWorkReviewWorker, n as MAX_WORK_REVIEW_REQUEST_BYTES, u as createNet } from "./chunks/worker.js";
import { loadConfig } from "./lib/config.js";
import { createHash, randomBytes } from "node:crypto";
import { constants } from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";
import { access, chmod, cp, lstat, mkdir, mkdtemp, readdir, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { execFile, spawn } from "node:child_process";
import { Entry } from "../../vendor/keychain.mjs";
// src/server/collectors/chatgpt/live.js
var MAX_LINE_BYTES = 8388608;
var KILL_GRACE_MS = 2e3;
function wrap(child) {
	const queue = [];
	let buffered = "";
	let closed = false;
	let wake = null;
	const poke = () => {
		const waiting = wake;
		wake = null;
		waiting?.();
	};
	const stop = () => {
		if (closed) return;
		child.stdin?.end();
		child.kill("SIGTERM");
		setTimeout(() => {
			if (!closed) child.kill("SIGKILL");
		}, KILL_GRACE_MS).unref();
	};
	child.stdout?.setEncoding("utf8");
	child.stdout?.on("data", (chunk) => {
		buffered += chunk;
		for (let at = buffered.indexOf("\n"); at >= 0; at = buffered.indexOf("\n")) {
			const line = buffered.slice(0, at).replace(/\r$/, "");
			buffered = buffered.slice(at + 1);
			if (line.trim() !== "") queue.push(line);
		}
		if (buffered.length > MAX_LINE_BYTES) {
			buffered = "";
			stop();
		}
		poke();
	});
	child.once("close", () => {
		closed = true;
		poke();
	});
	child.on("error", () => {
		closed = true;
		poke();
	});
	child.stdin?.on("error", () => void 0);
	return {
		send(line) {
			if (!closed && child.stdin?.writable) child.stdin.write(`${line}\n`);
		},
		async nextLine(timeoutMs) {
			const deadline = Date.now() + timeoutMs;
			for (;;) {
				const line = queue.shift();
				if (line !== void 0) return {
					kind: "line",
					line
				};
				if (closed) return { kind: "closed" };
				const left = deadline - Date.now();
				if (left <= 0) return { kind: "timeout" };
				await new Promise((resolve) => {
					const timer = setTimeout(done, left);
					function done() {
						clearTimeout(timer);
						if (wake === done) wake = null;
						resolve();
					}
					wake = done;
				});
			}
		},
		kill: stop
	};
}
function createLiveLauncher(options = {}) {
	const program = options.program ?? "codex";
	const args = options.args ?? ["app-server"];
	return () => new Promise((resolve, reject) => {
		const child = spawn(program, [...args], {
			stdio: [
				"pipe",
				"pipe",
				"ignore"
			],
			windowsHide: true,
			env: childEnvironment(options.env)
		});
		let settled = false;
		child.once("error", (error) => {
			if (settled) return;
			settled = true;
			if (error.code === "ENOENT") resolve(null);
			else reject(error);
		});
		child.once("spawn", () => {
			if (settled) return;
			settled = true;
			resolve(wrap(child));
		});
	});
}
// src/server/collectors/github/live.js
var nativeItem = (service, account) => new Entry(service, account);
function createKeychain(open = nativeItem) {
	return {
		get: (service, account) => open(service, account).getPassword(),
		set: (service, account, secret) => {
			open(service, account).setPassword(secret);
		},
		delete: (service, account) => open(service, account).deletePassword()
	};
}
var GH_TIMEOUT_MS = 5e3;
var GH_MAX_OUTPUT = 65536;
var runProgram = (program, args) => new Promise((resolve) => {
	execFile(program, [...args], {
		env: childEnvironment(),
		timeout: GH_TIMEOUT_MS,
		maxBuffer: GH_MAX_OUTPUT,
		windowsHide: true,
		encoding: "utf8"
	}, (error, stdout) => resolve(error ? null : stdout));
});
function createGhRunner(run = runProgram) {
	return async () => {
		const token = (await run("gh", [
			"auth",
			"token",
			"--hostname",
			"github.com"
		]))?.trim() ?? "";
		return token !== "" && /^[\x21-\x7e]+$/.test(token) ? token : null;
	};
}
function createLiveGithub() {
	return {
		net: createNet(),
		keyring: createKeychain(),
		gh: createGhRunner()
	};
}
// src/server/integrations/workReviewCodex/process.js
var MAX_STDOUT_BYTES = 524288;
function runCodexProcess(options) {
	const { program, args, cwd, env, signal, timeoutMs, input, protocol } = options;
	if (signal.aborted) return Promise.reject(new WorkReviewWorkerError("cancelled"));
	return new Promise((resolve, reject) => {
		const child = spawn(program, [...args], {
			cwd,
			env: childEnvironment(env),
			detached: true,
			stdio: [
				"pipe",
				"pipe",
				"ignore"
			]
		});
		const decoder = new TextDecoder("utf-8", { fatal: true });
		const chunks = [];
		let remaining = MAX_STDOUT_BYTES;
		let pending = "";
		let stopping = false;
		let failure;
		function stop(code, outputIssue) {
			if (code) failure ??= new WorkReviewWorkerError(code, outputIssue);
			if (stopping) return;
			stopping = true;
			child.stdin.destroy();
			if (child.pid !== void 0) try {
				process.kill(-child.pid, "SIGKILL");
			} catch {
				child.kill("SIGKILL");
			}
		}
		const cancel = () => stop("cancelled");
		const timer = setTimeout(() => stop("timeout"), timeoutMs);
		signal.addEventListener("abort", cancel, { once: true });
		if (signal.aborted) cancel();
		const send = (value) => {
			if (!stopping) child.stdin.write(value);
		};
		child.stdout.on("data", (chunk) => {
			if (stopping) return;
			remaining -= chunk.byteLength;
			if (remaining < 0) {
				stop("invalid_output", "response_size");
				return;
			}
			if (!protocol) {
				chunks.push(chunk);
				return;
			}
			try {
				pending += decoder.decode(chunk, { stream: true });
				for (let newline = pending.indexOf("\n"); newline >= 0 && !stopping; newline = pending.indexOf("\n")) {
					const line = pending.slice(0, newline);
					pending = pending.slice(newline + 1);
					protocol.line(line, send, stop);
				}
			} catch {
				stop("invalid_output", "codex_protocol");
			}
		});
		child.stdout.on("error", () => stop("unavailable"));
		child.stdin.on("error", () => stop("unavailable"));
		child.once("error", () => stop("unavailable"));
		child.once("close", (code) => {
			clearTimeout(timer);
			signal.removeEventListener("abort", cancel);
			if (failure !== void 0) {
				reject(failure);
				return;
			}
			try {
				resolve({
					code,
					stdout: decoder.decode(Buffer.concat(chunks))
				});
			} catch {
				reject(new WorkReviewWorkerError("invalid_output", "codex_encoding"));
			}
		});
		if (protocol) protocol.start(send);
		else child.stdin.end(input);
	});
}
// src/server/integrations/workReviewCodex/metadata.js
var MIN_CODEX_VERSION = "0.169.1";
function isSupportedCodexVersion(version) {
	if (typeof version !== "string") return false;
	const parse = (value) => value.match(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)?.slice(1).map(Number);
	const found = parse(version);
	const minimum = parse(MIN_CODEX_VERSION);
	if (!found) return false;
	for (let index = 0; index < 3; index += 1) if (found[index] !== minimum[index]) return found[index] > minimum[index];
	return true;
}
var CHATGPT_ORIGIN = "https://chatgpt.com";
function record(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
function call(send, id, method, params) {
	send(JSON.stringify({
		id,
		method,
		params
	}) + "\n");
}
function isUrl(value, origin, path) {
	if (typeof value !== "string") return false;
	try {
		const url = new URL(value);
		return url.origin === origin && url.pathname.replace(/\/$/, "") === path && !url.username && !url.password && !url.search && !url.hash;
	} catch {
		return false;
	}
}
function supportedConfig(config) {
	const backend = config["chatgpt_base_url"];
	const openAiBase = config["openai_base_url"];
	const provider = config["model_provider"];
	return (backend == null || isUrl(backend, "https://chatgpt.com", "/backend-api")) && (openAiBase == null || isUrl(openAiBase, "https://api.openai.com", "/v1") || isUrl(openAiBase, "https://chatgpt.com", "/backend-api/codex")) && (provider == null || provider === "openai") && config["forced_login_method"] == null && config["forced_chatgpt_workspace_id"] == null;
}
function parseConfig(result) {
	const reply = record(result);
	const effective = record(reply?.["config"]);
	const origins = record(reply?.["origins"]);
	const layers = reply?.["layers"];
	if (!effective || !origins || !Array.isArray(layers)) return false;
	const store = effective["cli_auth_credentials_store"];
	if (!(store === void 0 || store === "file")) return false;
	return supportedConfig(effective) && Object.values(origins).every((value) => {
		const type = record(record(value)?.["name"])?.["type"];
		return type === "user" || type === "sessionFlags" || type === "packagedDefaults";
	}) && layers.every((value) => {
		const layer = record(value);
		const type = record(layer?.["name"])?.["type"];
		const config = record(layer?.["config"]);
		if (!config) return false;
		if (type === "user" || type === "packagedDefaults") return supportedConfig(config);
		return type === "sessionFlags" || Object.keys(config).length === 0;
	});
}
function parseAccount(result) {
	const reply = record(result);
	if (!reply || !("account" in reply)) return { status: "unavailable" };
	if (reply["account"] === null) return { status: "sign_in_required" };
	if (record(reply["account"])?.["type"] !== "chatgpt") return { status: "unsupported" };
	const routing = record(reply["workspaceRouting"]);
	const workspaceId = routing?.["chatgptAccountId"];
	const userId = reply["userId"];
	if (!isUrl(routing?.["backendOrigin"], "https://chatgpt.com", "") || typeof workspaceId !== "string" || !workspaceId || typeof userId !== "string" || !userId) return { status: "unsupported" };
	return {
		status: "connected",
		connectionId: createHash("sha256").update(JSON.stringify([
			"hq-work-review-codex",
			userId,
			workspaceId
		])).digest("hex")
	};
}
async function readCodexMetadata(run, options, args) {
	let status = { status: "unavailable" };
	let step = 1;
	await run({
		...options,
		args,
		protocol: {
			start(send) {
				call(send, 1, "initialize", {
					clientInfo: {
						name: "agent-productivity",
						version: "1"
					},
					capabilities: { experimentalApi: true }
				});
			},
			line(line, send, stop) {
				const message = record(JSON.parse(line));
				if (!message || message["id"] !== step || "method" in message) return;
				if ("error" in message) {
					const error = record(message["error"]);
					if (step === 4 && /sign in|unauthori[sz]ed|\b401\b/i.test(String(error?.["message"] ?? ""))) status = { status: "sign_in_required" };
					stop();
					return;
				}
				const result = message["result"];
				switch (step) {
					case 1:
						call(send, void 0, "initialized", {});
						call(send, ++step, "config/read", { includeLayers: true });
						break;
					case 2:
						if (parseConfig(result)) call(send, ++step, "configRequirements/read", {});
						else {
							status = { status: "unsupported" };
							stop();
						}
						break;
					case 3:
						if (record(result)?.["requirements"] === null) call(send, ++step, "account/read", { refreshToken: false });
						else {
							status = { status: "unsupported" };
							stop();
						}
						break;
					case 4:
						status = parseAccount(result);
						stop();
				}
			}
		}
	});
	return status;
}
async function initializeOnly(run, options, args) {
	let initialized = false;
	await run({
		...options,
		args,
		protocol: {
			start(send) {
				call(send, 1, "initialize", {
					clientInfo: {
						name: "agent-productivity",
						version: "1"
					},
					capabilities: { experimentalApi: true }
				});
			},
			line(line, _send, stop) {
				const message = record(JSON.parse(line));
				if (!message || message["id"] !== 1 || "method" in message) return;
				initialized = "result" in message && !("error" in message);
				stop();
			}
		}
	});
	return initialized;
}
function modelText(stdout, code) {
	let text;
	let completed = false;
	let finalFailure;
	for (const line of stdout.split("\n")) {
		if (!line) continue;
		let value;
		try {
			value = record(JSON.parse(line));
		} catch {
			throw new WorkReviewWorkerError("invalid_output", "codex_events");
		}
		const type = value?.["type"];
		if (type === "turn.completed") {
			if (completed) throw new WorkReviewWorkerError("invalid_output", "codex_events");
			completed = true;
		} else if (type === "turn.failed") {
			const message = record(value?.["error"])?.["message"];
			finalFailure = typeof message === "string" ? message : "";
		} else if (type === "item.completed" || type === "item.started" || type === "item.updated") {
			const item = record(value?.["item"]);
			const kind = item?.["type"];
			if (kind !== "agent_message" && kind !== "reasoning" && kind !== "error") throw new WorkReviewWorkerError("invalid_output", "codex_events");
			if (type === "item.completed" && kind === "agent_message") {
				if (typeof item?.["text"] !== "string") throw new WorkReviewWorkerError("invalid_output", "codex_events");
				text = item["text"];
			}
		} else if (type !== "thread.started" && type !== "turn.started" && type !== "error") throw new WorkReviewWorkerError("invalid_output", "codex_events");
	}
	if (code !== 0 || finalFailure !== void 0) {
		if (/\b401\b|sign in|unauthori[sz]ed/i.test(finalFailure ?? "")) throw new WorkReviewWorkerError("sign_in_required");
		if (/\b429\b|usage limit|quota exceeded|rate limit/i.test(finalFailure ?? "")) throw new WorkReviewWorkerError("usage_limit");
		if (/model (?:is not available|not found|is not supported)/i.test(finalFailure ?? "")) throw new WorkReviewWorkerError("model_unavailable");
		throw new WorkReviewWorkerError("unavailable");
	}
	if (!completed || !text) throw new WorkReviewWorkerError("invalid_output", "codex_events");
	return text;
}
// src/server/integrations/workReviewCodex/warm-state.js
var MARKER = ".hq-seeded";
var SEEDING_PREFIX = ".seeding-";
var TEMPLATE_PREFIX = "seed-";
var RETRY_AFTER_FAILURE_MS = 6e5;
async function refuseLinks(source) {
	if ((await lstat(source)).isSymbolicLink()) throw new Error("The Codex state template contains a link.");
	return true;
}
async function assertNoLinks(path) {
	const entry = await lstat(path);
	if (entry.isSymbolicLink()) throw new Error("The Codex state template contains a link.");
	if (!entry.isDirectory()) return;
	for (const name of await readdir(path)) await assertNoLinks(join(path, name));
}
async function removeAll(path) {
	try {
		await rm(path, {
			recursive: true,
			force: true
		});
	} catch {
		await writable(path);
		await rm(path, {
			recursive: true,
			force: true
		});
	}
}
async function writable(path) {
	const entry = await lstat(path).catch(() => null);
	if (entry === null || !entry.isDirectory()) return;
	await chmod(path, 448);
	for (const name of await readdir(path)) await writable(join(path, name));
}
function createWarmState(options) {
	const { root, onTiming } = options;
	const building = /* @__PURE__ */ new Map();
	const failedUntil = /* @__PURE__ */ new Map();
	const staging = /* @__PURE__ */ new Set();
	const templatePath = (key) => join(root, `${TEMPLATE_PREFIX}${key}`);
	async function prepareRoot() {
		await mkdir(root, {
			recursive: true,
			mode: 448
		});
		await chmod(root, 448);
	}
	async function ready(key) {
		try {
			return (await readdir(templatePath(key))).includes(MARKER);
		} catch {
			return false;
		}
	}
	async function build(key, signal, seed) {
		const started = performance.now();
		const name = `${SEEDING_PREFIX}${randomBytes(6).toString("hex")}`;
		const folder = join(root, name);
		staging.add(name);
		try {
			for (const entry of await readdir(root)) if (entry.startsWith(SEEDING_PREFIX) && !staging.has(entry)) await rm(join(root, entry), {
				recursive: true,
				force: true
			});
			else if (entry.startsWith(TEMPLATE_PREFIX) && entry !== `${TEMPLATE_PREFIX}${key}` && !building.has(entry.slice(5))) await rm(join(root, entry), {
				recursive: true,
				force: true
			});
			const folders = {
				state: join(folder, "state"),
				home: join(folder, "home"),
				work: join(folder, "work"),
				logs: join(folder, "logs")
			};
			await mkdir(folder, { mode: 448 });
			await Promise.all(Object.values(folders).map((folder) => mkdir(folder, { mode: 448 })));
			await seed(folders, signal);
			await assertNoLinks(folders.state);
			await writeFile(join(folders.state, MARKER), "ok\n", { mode: 384 });
			await rm(templatePath(key), {
				recursive: true,
				force: true
			});
			await rename(folders.state, templatePath(key));
			onTiming?.("warm_seed", Math.round(performance.now() - started));
			return true;
		} catch {
			if (!signal.aborted) failedUntil.set(key, performance.now() + RETRY_AFTER_FAILURE_MS);
			return false;
		} finally {
			await rm(folder, {
				recursive: true,
				force: true
			}).catch(() => void 0);
			staging.delete(name);
		}
	}
	return {
		async restore(key, destination, signal, seed) {
			try {
				await prepareRoot();
				if (!await ready(key)) {
					if ((failedUntil.get(key) ?? 0) > performance.now()) return false;
					let pending = building.get(key);
					if (!pending) {
						pending = build(key, signal, seed).finally(() => building.delete(key));
						building.set(key, pending);
					}
					if (!await pending || !await ready(key)) return false;
				}
				const started = performance.now();
				await cp(templatePath(key), destination, {
					recursive: true,
					filter: refuseLinks
				});
				await rm(join(destination, MARKER), { force: true });
				onTiming?.("warm_restore", Math.round(performance.now() - started));
				return true;
			} catch {
				await removeAll(templatePath(key)).catch(() => void 0);
				await removeAll(destination);
				await mkdir(destination, { mode: 448 });
				return false;
			}
		},
		async discard(key) {
			await rm(templatePath(key), {
				recursive: true,
				force: true
			}).catch(() => void 0);
		}
	};
}
// src/server/integrations/workReviewCodex/index.js
var PROBE_TIMEOUT_MS = 2e4;
var SEED_TIMEOUT_MS = 45e3;
var STATUS_TIMEOUT_MS = 23e3;
var STATUS_CACHE_MS = 15e3;
var MODEL_TIMEOUT_MS = 6e4;
var DEFAULT_MODEL = "gpt-6.2-sol";
var NATIVE_PATH = "/usr/bin:/bin:/usr/sbin:/sbin";
var MAX_PROMPT_BYTES = MAX_WORK_REVIEW_REQUEST_BYTES + 16384;
var DISABLED_FEATURES = [
	"apps",
	"goals",
	"hooks",
	"memories",
	"multi_agent_v2",
	"plugins",
	"shell_snapshot",
	"shell_tool",
	"view_image"
];
function flags(...overrides) {
	return overrides.flatMap((value) => ["-c", value]);
}
function firstPartyFlags() {
	return flags("model_provider=\"openai\"", `chatgpt_base_url="${CHATGPT_ORIGIN}/backend-api"`, `openai_base_url="${CHATGPT_ORIGIN}/backend-api/codex"`);
}
function commonFlags(logDirectory) {
	return flags(...DISABLED_FEATURES.map((feature) => `features.${feature}=false`), "analytics.enabled=false", "otel.exporter=\"none\"", "otel.log_user_prompt=false", "otel.metrics_exporter=\"none\"", "otel.trace_exporter=\"none\"", "check_for_update_on_startup=false", "project_doc_max_bytes=0", "project_root_markers=[]", "skills.bundled.enabled=false", "skills.include_instructions=false", "web_search=\"disabled\"", `log_dir=${JSON.stringify(logDirectory)}`);
}
function seedArgs(logDirectory) {
	return [
		"app-server",
		"--strict-config",
		...commonFlags(logDirectory),
		...firstPartyFlags()
	];
}
function modelArgs(cwd, logs, schema, model) {
	return [
		"exec",
		"--ephemeral",
		"--ignore-user-config",
		"--ignore-rules",
		"--strict-config",
		"--json",
		"--skip-git-repo-check",
		"--cd",
		cwd,
		"--output-schema",
		schema,
		"--model",
		model,
		...commonFlags(logs),
		...flags("approval_policy=\"never\"", "cli_auth_credentials_store=\"file\"", "default_permissions=\"hq-work-review\"", "permissions.hq-work-review.filesystem={\":root\"=\"deny\"}", "permissions.hq-work-review.network.enabled=false", "model_provider=\"openai\"", "model_reasoning_effort=\"low\"", `chatgpt_base_url="${CHATGPT_ORIGIN}/backend-api"`),
		"-"
	];
}
async function findCodex(path) {
	for (const directory of path.split(delimiter)) {
		if (!isAbsolute(directory)) continue;
		const source = join(directory, "codex");
		try {
			await access(source, constants.X_OK);
		} catch {
			continue;
		}
		return await realpath(source);
	}
}
async function fileStamp(file, allowMissing = false) {
	try {
		const value = await stat(file, { bigint: true });
		if (value.isFile()) return [
			value.dev,
			value.ino,
			value.mtimeNs,
			value.ctimeNs,
			value.size
		].join(":");
	} catch (error) {
		if (allowMissing && error.code === "ENOENT") return "missing";
	}
}
function cancelled(signal) {
	if (signal.aborted) throw new WorkReviewWorkerError("cancelled");
}
function createWorkReviewCodex(options) {
	const home = options.home;
	const env = options.env ?? process.env;
	const model = options.model ?? DEFAULT_MODEL;
	const run = options.runProcess ?? runCodexProcess;
	const configuredHome = env["CODEX_HOME"];
	const codexHome = configuredHome ?? join(home, ".codex");
	let modelRuns = 0;
	let statusInProgress;
	let statusGeneration = 0;
	let displayCache;
	const credentialStamp = () => fileStamp(join(codexHome, "auth.json"));
	async function statusStamp() {
		const program = await findCodex(env["PATH"] ?? NATIVE_PATH);
		if (!program) return void 0;
		const stamps = await Promise.all([
			credentialStamp(),
			fileStamp(join(codexHome, "config.toml"), true),
			fileStamp(program)
		]);
		if (stamps.every((stamp) => stamp !== void 0)) return JSON.stringify([program, ...stamps]);
	}
	let timingListener;
	const emit = (phase, started) => timingListener?.(phase, Math.round(performance.now() - started));
	async function timed(phase, work) {
		const started = performance.now();
		try {
			return await work();
		} finally {
			emit(phase, started);
		}
	}
	const warmState = options.stateDir ? createWarmState({
		root: options.stateDir,
		onTiming: (phase, ms) => timingListener?.(phase, ms)
	}) : void 0;
	async function seedTemplate(program, folders, signal) {
		if (!await initializeOnly(run, {
			program,
			cwd: folders.work,
			env: {
				HOME: home,
				PATH: NATIVE_PATH,
				TMPDIR: folders.state,
				CODEX_SQLITE_HOME: folders.state,
				CODEX_HOME: folders.home
			},
			signal,
			timeoutMs: SEED_TIMEOUT_MS
		}, seedArgs(folders.logs))) throw new Error("Codex did not finish starting");
	}
	async function inScratch(signal, work) {
		cancelled(signal);
		if (options.runProcess === void 0 && (process.platform !== "darwin" || process.arch !== "arm64") || !isAbsolute(home) || !isAbsolute(codexHome)) throw new WorkReviewWorkerError("unsupported");
		const program = await findCodex(env["PATH"] ?? NATIVE_PATH);
		if (!program) throw new WorkReviewWorkerError("unsupported");
		const privateDir = await mkdtemp(join(tmpdir(), "hq-review-"));
		try {
			const cwd = join(privateDir, "work");
			const logs = join(privateDir, "logs");
			const state = join(privateDir, "state");
			await Promise.all([
				mkdir(cwd, { mode: 448 }),
				mkdir(logs, { mode: 448 }),
				mkdir(state, { mode: 448 })
			]);
			const childEnv = {
				HOME: home,
				PATH: NATIVE_PATH,
				TMPDIR: state,
				CODEX_SQLITE_HOME: state,
				...configuredHome === void 0 ? {} : { CODEX_HOME: configuredHome }
			};
			const startup = await timed("probe", () => run({
				program,
				args: [
					"app-server",
					"--print-startup-config",
					"--strict-config",
					...firstPartyFlags()
				],
				cwd,
				env: {
					...childEnv,
					CODEX_HOME: state
				},
				signal,
				timeoutMs: PROBE_TIMEOUT_MS
			}));
			const metadata = startup.code === 0 ? record(JSON.parse(startup.stdout)) : void 0;
			if (!metadata || !isSupportedCodexVersion(metadata["appServerVersion"]) || record(metadata["configRequirements"])?.["requirements"] !== null) throw new WorkReviewWorkerError("unsupported");
			cancelled(signal);
			const scratch = {
				program,
				cwd,
				privateDir,
				logs,
				state,
				childEnv,
				templateKey: void 0
			};
			const stamp = warmState ? await fileStamp(program) : void 0;
			if (warmState && stamp) {
				const key = createHash("sha256").update(JSON.stringify([
					program,
					stamp,
					metadata["appServerVersion"],
					home,
					NATIVE_PATH,
					seedArgs("")
				])).digest("hex").slice(0, 24);
				if (await warmState.restore(key, state, signal, (folders, seedSignal) => seedTemplate(program, folders, seedSignal))) scratch.templateKey = key;
				cancelled(signal);
			}
			return await work(scratch);
		} finally {
			await rm(privateDir, {
				recursive: true,
				force: true
			});
		}
	}
	async function inspectOnce(scratch, signal) {
		const before = await credentialStamp();
		const account = await readCodexMetadata(run, {
			program: scratch.program,
			cwd: scratch.cwd,
			env: scratch.childEnv,
			signal,
			timeoutMs: PROBE_TIMEOUT_MS
		}, [
			"app-server",
			"--strict-config",
			...commonFlags(scratch.logs),
			...firstPartyFlags()
		]);
		if (account.status !== "connected") return { account };
		if (!before || before !== await credentialStamp()) return { account: { status: "unavailable" } };
		return {
			account,
			stamp: before
		};
	}
	async function inspect(scratch, signal, phase) {
		return await timed(phase, async () => {
			const key = scratch.templateKey;
			if (!key || !warmState) return await inspectOnce(scratch, signal);
			let result;
			try {
				result = await inspectOnce(scratch, signal);
			} catch (error) {
				if (signal.aborted || error instanceof WorkReviewWorkerError && error.code === "cancelled") throw error;
			}
			if (result && result.account.status !== "unavailable") return result;
			scratch.templateKey = void 0;
			await warmState.discard(key);
			await rm(scratch.state, {
				recursive: true,
				force: true
			});
			await mkdir(scratch.state, { mode: 448 });
			return await inspectOnce(scratch, signal);
		});
	}
	async function discover(signal) {
		try {
			return await inScratch(signal, async (scratch) => {
				const { account } = await inspect(scratch, signal, "inspect");
				return account;
			});
		} catch (error) {
			if (error instanceof WorkReviewWorkerError && error.code === "unsupported") return { status: "unsupported" };
			return { status: "unavailable" };
		}
	}
	async function displayStatus(signal) {
		const generation = statusGeneration;
		const stamp = await statusStamp().catch(() => void 0);
		if (signal.aborted || generation !== statusGeneration) return { status: "unavailable" };
		if (stamp && displayCache?.stamp === stamp && performance.now() < displayCache.expiresAt) return displayCache.account;
		const account = await discover(signal);
		if (signal.aborted || generation !== statusGeneration) return { status: "unavailable" };
		if (account.status !== "connected" || !stamp) return account;
		const after = await statusStamp().catch(() => void 0);
		if (signal.aborted || generation !== statusGeneration || stamp !== after) return { status: "unavailable" };
		displayCache = {
			stamp,
			expiresAt: performance.now() + STATUS_CACHE_MS,
			account
		};
		return account;
	}
	async function runModel(binding, request, signal) {
		cancelled(signal);
		if (modelRuns >= 4) throw new WorkReviewWorkerError("unavailable");
		const prompt = `${request.instructions}\n\nEvidence (JSON):\n${request.input}\n`;
		if (Buffer.byteLength(prompt) > MAX_PROMPT_BYTES) throw new WorkReviewWorkerError("invalid_input");
		modelRuns += 1;
		try {
			return await inScratch(signal, async (scratch) => {
				const { account, stamp } = await inspect(scratch, signal, "inspect");
				if (account.status !== "connected") throw new WorkReviewWorkerError(account.status);
				if ("id" in binding ? account.connectionId !== binding.id : stamp !== binding.approvedStamp) throw new WorkReviewWorkerError("sign_in_required");
				const schema = join(scratch.privateDir, "schema.json");
				await writeFile(schema, JSON.stringify(request.outputSchema), {
					mode: 384,
					flag: "wx"
				});
				if (await credentialStamp() !== stamp) throw new WorkReviewWorkerError("sign_in_required");
				const reply = await timed("exec", () => run({
					program: scratch.program,
					args: modelArgs(scratch.cwd, scratch.logs, schema, model),
					cwd: scratch.cwd,
					env: scratch.childEnv,
					input: prompt,
					timeoutMs: MODEL_TIMEOUT_MS,
					signal
				}));
				if (await credentialStamp() !== stamp) {
					const current = await inspect(scratch, signal, "inspect_after_exec");
					if (current.account.status !== "connected" || current.account.connectionId !== account.connectionId) throw new WorkReviewWorkerError("sign_in_required");
				}
				return modelText(reply.stdout, reply.code);
			});
		} finally {
			modelRuns -= 1;
		}
	}
	return {
		status(signal) {
			if (signal) return displayStatus(AbortSignal.any([signal, AbortSignal.timeout(STATUS_TIMEOUT_MS)]));
			if (!statusInProgress) {
				const pending = displayStatus(AbortSignal.timeout(STATUS_TIMEOUT_MS)).finally(() => {
					if (statusInProgress === pending) statusInProgress = void 0;
				});
				statusInProgress = pending;
			}
			return statusInProgress;
		},
		observeTiming(listener) {
			timingListener = listener;
		},
		invalidateStatus() {
			statusGeneration++;
			statusInProgress = void 0;
			displayCache = void 0;
		},
		worker(connectionId) {
			return createWorkReviewWorker({ runModel: (request, signal) => runModel({ id: connectionId }, request, signal) });
		},
		async manualWorker() {
			const approvedStamp = await credentialStamp();
			if (!approvedStamp) throw new WorkReviewWorkerError("sign_in_required");
			return createWorkReviewWorker({ runModel: (request, signal) => runModel({ approvedStamp }, request, signal) });
		}
	};
}
// src/server/live.js
function liveBootDeps() {
	const home = homedir();
	const env = process.env;
	const github = createLiveGithub();
	return {
		workReviewCodex: createWorkReviewCodex({
			home,
			env,
			stateDir: join(loadConfig(env).dataDir, "work-review-codex")
		}),
		workReview: {
			keyring: github.keyring,
			authNet: createNet({ scope: "work-review-auth" }),
			modelNet: createNet({
				scope: "work-review",
				timeoutMs: 6e4
			})
		},
		local: {
			env,
			home
		},
		github,
		paseo: {},
		chatgpt: { launch: createLiveLauncher() },
		claude: {
			env,
			home
		}
	};
}
export { liveBootDeps };
