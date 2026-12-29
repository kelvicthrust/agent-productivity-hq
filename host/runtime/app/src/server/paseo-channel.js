import "./chunks/rolldown-runtime.js";
import { d as createPaseoNative, u as packageVersion } from "./chunks/boot.js";
import { ConfigError } from "./lib/config.js";
import { n as serviceLines, t as paseoMessageBytes } from "./chunks/service-lines.js";
import { z } from "../../vendor/zod.js";
// src/server/paseo-channel.js
function parseRemote(ownerLogin, remoteHost) {
	if (typeof ownerLogin !== "string" || !/^[!-~]+$/.test(ownerLogin) || ownerLogin.includes(",")) throw new ConfigError("Paseo must supply a Tailscale owner login as a single printable ASCII value.");
	const host = typeof remoteHost === "string" ? remoteHost.toLowerCase() : "";
	const match = host.match(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+ts\.net(?::([1-9]\d{0,4}))?$/);
	if (!match || match[1] && Number(match[1]) > 65535) throw new ConfigError("Paseo must supply the Tailscale Serve hostname and its port when applicable.");
	return {
		host,
		ownerLogin
	};
}
var id = z.int().positive();
var readResult = z.discriminatedUnion("ok", [z.strictObject({
	type: z.literal("paseo-read-result"),
	id,
	ok: z.literal(true),
	value: z.json()
}), z.strictObject({
	type: z.literal("paseo-read-result"),
	id,
	ok: z.literal(false)
})]);
var operation = z.discriminatedUnion("type", [
	z.strictObject({
		type: z.literal("native"),
		id,
		request: z.json()
	}),
	z.strictObject({
		type: z.literal("attach-remote"),
		id,
		ownerLogin: z.string(),
		remoteHost: z.string()
	}),
	z.strictObject({
		type: z.literal("detach-remote"),
		id
	}),
	z.strictObject({
		type: z.literal("issue-browser-ticket"),
		id
	})
]);
function paseoReads(signal, reply) {
	const pendingReads = /* @__PURE__ */ new Map();
	let nextReadId = 0;
	const readPaseo = (request) => new Promise((resolve, reject) => {
		const readId = ++nextReadId;
		const timer = setTimeout(() => finish(), request.kind === "usage" ? 24e3 : 8e3).unref();
		function finish(result) {
			clearTimeout(timer);
			pendingReads.delete(readId);
			if (result?.ok) resolve(result.value);
			else reject(/* @__PURE__ */ new Error("The Paseo host read did not complete."));
		}
		if (signal.aborted) {
			finish();
			return;
		}
		pendingReads.set(readId, finish);
		reply({
			type: "paseo-read",
			id: readId,
			request
		}).catch(() => finish());
	});
	signal.addEventListener("abort", () => {
		for (const finish of pendingReads.values()) finish();
	}, { once: true });
	function receive(message) {
		const read = readResult.safeParse(message);
		if (!read.success) return false;
		pendingReads.get(read.data.id)?.(read.data);
		return true;
	}
	return {
		read: readPaseo,
		receive
	};
}
function paseoCommands(server, config, signal, reply) {
	let remote;
	let remoteOperation = Promise.resolve();
	const native = createPaseoNative({
		server,
		config
	});
	function handle(raw) {
		if (signal.aborted) return false;
		const parsed = operation.safeParse(raw);
		if (!parsed.success) return false;
		const command = parsed.data;
		const respond = (value) => {
			if (!signal.aborted) reply({
				id: command.id,
				...value
			}).catch(() => void 0);
		};
		async function run() {
			if (signal.aborted) return;
			if (command.type === "native") {
				try {
					respond({
						type: "native-result",
						result: await native(command.request)
					});
				} catch {
					respond({
						type: "native-result",
						result: {
							ok: false,
							reason: "dashboard-unavailable",
							message: "Agent HQ could not complete the request."
						}
					});
				}
				return;
			}
			try {
				if (command.type === "issue-browser-ticket") {
					const issued = remote?.issueBrowserTicket();
					respond(issued ? {
						type: "browser-ticket-result",
						ok: true,
						...issued
					} : {
						type: "browser-ticket-result",
						ok: false
					});
				} else if (command.type === "attach-remote") {
					const access = parseRemote(command.ownerLogin, command.remoteHost);
					if (remote || !server.attachRemote || server.remotePort) throw new Error("Cannot attach the Tailscale Serve listener.");
					remote = await server.attachRemote(access);
					respond({
						type: "remote-result",
						ok: true,
						port: remote.port
					});
				} else {
					await remote?.close();
					remote = void 0;
					respond({
						type: "remote-result",
						ok: true
					});
				}
			} catch {
				respond({
					type: command.type === "issue-browser-ticket" ? "browser-ticket-result" : "remote-result",
					ok: false
				});
			}
		}
		const work = command.type === "native" ? run() : remoteOperation = remoteOperation.then(run);
		server.trackManagedOperation?.(work);
		return true;
	}
	async function close() {
		await remoteOperation;
		await remote?.close();
	}
	return {
		handle,
		close
	};
}
var start = z.strictObject({
	type: z.literal("start"),
	version: z.string().min(1)
});
function createPaseoChannel({ server, config, socket, onReady }) {
	const stop = new AbortController();
	const timer = setTimeout(() => socket.destroy(), 8e3).unref();
	let commands;
	const reply = serviceLines({
		socket,
		maxRead: paseoMessageBytes,
		maxWrite: paseoMessageBytes,
		onMessage
	});
	const reads = paseoReads(stop.signal, reply);
	function onMessage(message) {
		if (stop.signal.aborted) return;
		if (!commands) {
			const parsed = start.safeParse(message);
			const version = packageVersion();
			if (!parsed.success) return refuse("config-invalid");
			if (parsed.data.version !== version) return refuse("version-mismatch");
			if (server.mode === "recovery") return refuse("database-recovery");
			if (!server.paseoApp || server.mode !== "normal") return refuse("startup-failed");
			clearTimeout(timer);
			commands = paseoCommands({
				...server,
				app: server.paseoApp
			}, config, stop.signal, reply);
			reply({
				type: "ready",
				version,
				port: config.port
			}).catch(disconnect);
			if (!socket.destroyed) onReady?.();
			return;
		}
		if (!reads.receive(message) && !commands.handle(message)) disconnect();
	}
	function refuse(code) {
		stop.abort();
		reply({
			type: "error",
			code
		}).then(disconnect, disconnect);
	}
	function disconnect() {
		stop.abort();
		socket.destroy();
	}
	return {
		read: (request) => commands && !socket.destroyed ? reads.read(request) : Promise.reject(/* @__PURE__ */ new Error("The Paseo host is not ready.")),
		closed: new Promise((resolve, reject) => {
			socket.on("error", disconnect);
			socket.once("end", disconnect);
			function cleanup() {
				clearTimeout(timer);
				stop.abort();
				if (commands) commands.close().then(resolve, reject);
				else resolve();
			}
			if (socket.closed) cleanup();
			else {
				socket.once("close", cleanup);
				socket.resume();
			}
		})
	};
}
export { createPaseoChannel, parseRemote, paseoCommands, paseoReads };
