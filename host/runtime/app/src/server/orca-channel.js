import "./chunks/rolldown-runtime.js";
import { n as serviceLines } from "./chunks/service-lines.js";
import { i as ConnectResponse } from "./chunks/accounts.js";
// src/shared/orca-request.js
var REQUEST_LIMIT = 65536;
var REPLY_LIMIT = 1048576;
var DEADLINE_MS = 115e3;
var ORIGIN = "http://127.0.0.1:4317";
var MAX_BYTES = 1044480;
var encoder = new TextEncoder();
var link = /^\/api\/prs\/(?:[\w-]|%2[BbFf]|%3[Dd])+\/links\/[1-9]\d*$/;
var routes = {
	GET: [
		/^\/api\/(?:bootstrap|hq|overview|series|year|models|records|sources)$/,
		/^\/api\/hq\/claude-hooks$/,
		/^\/api\/work-review(?:\/(?:account|automation))?$/,
		/^\/api\/prs(?:\/(?:[\w-]|%2[BbFf]|%3[Dd])+)?$/,
		/^\/api\/usage\/(?:categories|groups)$/,
		/^\/api\/usage\/groups\/(?:__unknown|__untracked|[\w-]+%2[Ff][\w.-]+)\/roots$/,
		/^\/api\/repos(?:\/discover)?$/,
		/^\/api\/refresh\/[1-9]\d*$/,
		/^\/api\/accounts\/(?:github|chatgpt)\/connect\/[\w-]+$/,
		/^\/api\/accounts\/claude\/usage-capture\/preview$/
	],
	POST: [
		/^\/api\/(?:refresh|repos)$/,
		/^\/api\/repos\/[\w-]+\/[\w.-]+\/recheck$/,
		/^\/api\/accounts\/(?:github|chatgpt)\/(?:connect|disconnect)$/,
		/^\/api\/work-review\/(?:account\/disconnect|automation|generate)$/,
		/^\/api\/setup\/(?:discover|complete|reset)$/
	],
	PUT: [link, /^\/api\/(?:hq\/claude-hooks|accounts\/github\/app|accounts\/claude\/usage-capture)$/],
	DELETE: [link, /^\/api\/repos\/[\w-]+\/[\w.-]+$/]
};
var fits = (value) => encoder.encode(JSON.stringify(value)).byteLength <= MAX_BYTES;
function operation(input, { panel, signal }) {
	if (panel?.surface !== "panel" || panel.contributionId !== "hq") throw new Error();
	signal.throwIfAborted();
	if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error();
	if (Object.keys(input).some((key) => ![
		"method",
		"url",
		"body"
	].includes(key))) throw new Error();
	const { method, url, body } = input;
	if (typeof method !== "string" || !Object.hasOwn(routes, method) || typeof url !== "string" || url.includes("#") || encoder.encode(JSON.stringify({
		method,
		url,
		body
	})).byteLength > 65536) throw new Error();
	if (body !== void 0) {
		if (method === "GET" || typeof body !== "string") throw new Error();
		JSON.parse(body);
	}
	const target = new URL(ORIGIN + url);
	if (target.origin !== ORIGIN || target.pathname + target.search !== url || !routes[method]?.some((route) => route.test(target.pathname))) throw new Error();
	return {
		method,
		url,
		body
	};
}
async function call(send, { method, url, body }, signal) {
	signal.throwIfAborted();
	const headers = { Accept: "application/json" };
	if (method !== "GET") {
		headers["Content-Type"] = "application/json";
		headers["X-Agent-Productivity-Request"] = "1";
	}
	const response = await send(ORIGIN + url, {
		method,
		body,
		headers,
		signal,
		redirect: "error",
		credentials: "omit"
	});
	if (response.redirected || response.status >= 300 && response.status < 400) throw new Error();
	const result = {
		status: response.status,
		body: ""
	};
	if (!response.body) return result;
	const reader = response.body.getReader();
	const decoder = new TextDecoder("utf-8", { fatal: true });
	let bytes = 0;
	for (;;) {
		const { value, done } = await reader.read();
		if (done) break;
		bytes += value.byteLength;
		if (bytes > MAX_BYTES) throw new Error();
		result.body += decoder.decode(value, { stream: true });
	}
	result.body += decoder.decode();
	if (!fits(result)) throw new Error();
	return result;
}
function createHqHandler(version, send) {
	return async (input, { panel, signal }) => {
		const controller = new AbortController();
		try {
			const request = operation(input, {
				panel,
				signal
			});
			const deadline = AbortSignal.any([
				signal,
				controller.signal,
				AbortSignal.timeout(DEADLINE_MS)
			]);
			const probe = await call(send, {
				method: "GET",
				url: "/api/health"
			}, deadline);
			const health = JSON.parse(probe.body);
			if (probe.status !== 200 || health.status !== "ok" || health.version !== version || !Number.isSafeInteger(health.schemaVersion)) throw new Error();
			const result = await call(send, request, deadline);
			if (result.status === 200 && request.url.split("?")[0] === "/api/bootstrap" && JSON.parse(result.body).paseoManaged) throw new Error();
			return result;
		} catch {
			controller.abort();
			throw new Error("Agent Productivity HQ is unavailable.");
		}
	};
}
// src/server/orca-channel.js
function orcaSignIns() {
	const pending = /* @__PURE__ */ new Map();
	return {
		deadline: () => Math.max(0, ...Array.from(pending.values(), (flow) => flow.expires)),
		observe(request, reply) {
			if (reply.status < 200 || reply.status >= 300) return;
			const { method, url } = request;
			if (method === "POST" && url === "/api/setup/reset") return pending.clear();
			const match = url.match(/^\/api\/accounts\/(chatgpt|github)\/(connect|disconnect)(?:\/([\w-]+))?$/);
			if (!match) return;
			const account = match[1];
			if (method === "POST") {
				pending.delete(account);
				if (match[2] !== "connect") return;
				const offer = ConnectResponse.safeParse(JSON.parse(reply.body)).data;
				if (!offer?.loginId || !offer.expiresAt || offer.mode === "existing") return;
				const now = Date.now();
				const expires = Math.min(Date.parse(offer.expiresAt), now + 12e5);
				if (expires > now) pending.set(account, {
					id: offer.loginId,
					expires
				});
			} else if (match[3] && pending.get(account)?.id === match[3] && JSON.parse(reply.body).state !== "pending") pending.delete(account);
		}
	};
}
function createOrcaChannel(server, socket, port, version, signIns = orcaSignIns()) {
	const lifetime = new AbortController();
	const authority = "127.0.0.1:" + port;
	const handler = (remoteOrca) => createHqHandler(version, async (url, init) => {
		const target = new URL(url);
		target.port = String(port);
		const headers = new Headers(init.headers);
		headers.set("host", authority);
		return server.app.request(target.href, {
			...init,
			headers
		}, { remoteOrca });
	});
	const local = handler(false);
	const remote = handler(true);
	const context = {
		panel: {
			surface: "panel",
			contributionId: "hq",
			id: "orca"
		},
		signal: lifetime.signal
	};
	let last = 0;
	let inFlight = 0;
	const send = serviceLines({
		socket,
		maxRead: REQUEST_LIMIT,
		maxWrite: REPLY_LIMIT,
		onMessage(input) {
			if (!input || typeof input !== "object" || !("id" in input) || !("request" in input) || !("version" in input) || input.version !== version || !("remote" in input) || typeof input.remote !== "boolean" || Object.keys(input).length !== 4 || typeof input.id !== "number" || !Number.isSafeInteger(input.id) || input.id <= last || inFlight >= 64) {
				socket.destroy();
				return;
			}
			const id = last = input.id;
			const dispatch = input.remote ? remote : local;
			inFlight++;
			const work = dispatch(input.request, context).then((result) => {
				signIns.observe(input.request, result);
				return send({
					id,
					...result
				});
			}, () => send({
				id,
				error: true
			})).catch(() => {
				socket.destroy();
			}).finally(() => {
				inFlight--;
			});
			server.trackManagedOperation?.(work);
		}
	});
	const disconnect = () => {
		lifetime.abort();
		socket.destroy();
	};
	socket.once("end", disconnect);
	socket.on("error", disconnect);
	socket.once("close", () => lifetime.abort());
	socket.resume();
}
export { createOrcaChannel, orcaSignIns };
