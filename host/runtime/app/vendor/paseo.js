import { Un as object, nr as string } from "./shared-Cw4oyfi1.js";
import { t as createHostActions } from "./shared-BV4fj2f3.js";
import { n as DaemonClient } from "./shared-BJZEH7B9.js";
// node_modules/.pnpm/@getpaseo+protocol@0.15.3/node_modules/@getpaseo/protocol/dist/agent-labels.js
var PARENT_SERVER_ID_LABEL = "paseo.parent-server-id";
var PARENT_AGENT_ID_LABEL = "paseo.parent-agent-id";
function parentAddressLabels(parent) {
	return {
		[PARENT_AGENT_ID_LABEL]: parent.agentId,
		[PARENT_SERVER_ID_LABEL]: parent.serverId
	};
}
// node_modules/.pnpm/@getpaseo+client@0.15.3/node_modules/@getpaseo/client/dist/terminals/index.js
var TerminalSchema = object({
	id: string(),
	workspaceId: string(),
	cwd: string(),
	name: string()
});
/** @package */
function createTerminalActions(daemonClient, resolveWorkspaceDirectory) {
	function client() {
		daemonClient.ensureConnected();
		if (daemonClient.getLastServerInfoMessage()?.features?.workspaceTerminals !== true) throw new Error("Update the host to use workspace terminals through the SDK.");
		return daemonClient;
	}
	const list = async (options = {}) => {
		const result = await client().listTerminals(options.cwd, options.requestId, { workspaceId: options.workspaceId });
		return {
			entries: result.terminals.map((terminal) => TerminalSchema.parse(terminal)),
			requestId: result.requestId
		};
	};
	const ref = (terminal) => {
		const id = typeof terminal === "string" ? terminal : terminal.id;
		let current = typeof terminal === "string" ? null : terminal;
		const write = (data) => {
			client().sendTerminalInput(id, {
				type: "input",
				data
			});
			return data.length;
		};
		return {
			id,
			current: () => current,
			refresh: async (options) => {
				current = (await list(options)).entries.find((entry) => entry.id === id) ?? null;
				return current;
			},
			write,
			sendKeys: (keys) => write(keys.map(resolveKeyToken).join("")),
			capture: (options = {}) => {
				const { requestId, ...captureOptions } = options;
				return client().captureTerminal(id, captureOptions, requestId);
			},
			kill: async (requestId) => {
				if (!(await client().killTerminal(id, requestId)).success) throw new Error(`Failed to kill terminal ${id}`);
				current = null;
			}
		};
	};
	return {
		create: async ({ workspaceId, cwd, name, requestId, ...options }) => {
			const driver = client();
			if (!workspaceId) throw new Error("workspaceId is required");
			const directory = cwd ?? await resolveWorkspaceDirectory(workspaceId);
			const result = await driver.createTerminal(directory, name, requestId, {
				...options,
				workspaceId
			});
			if (result.error || !result.terminal) throw new Error(result.error ?? "The daemon did not create a terminal");
			return ref(TerminalSchema.parse(result.terminal));
		},
		list,
		ref
	};
}
function resolveKeyToken(key) {
	switch (key) {
		case "Enter": return "\r";
		case "Tab": return "	";
		case "Escape": return "\x1B";
		case "Space": return " ";
		case "BSpace": return "";
		case "C-c": return "";
		case "C-d": return "";
		case "C-z": return "";
		case "C-l": return "\f";
		case "C-a": return "";
		case "C-e": return "";
		default: return key;
	}
}
// node_modules/.pnpm/@getpaseo+client@0.15.3/node_modules/@getpaseo/client/dist/index.js
/**
* Coding turns routinely run for minutes, so the handle waits far longer than
* the transport's own conservative default.
*/
var DEFAULT_WAIT_FOR_FINISH_MS = 6e5;
function createPaseoClient(config) {
	const daemonClient = new DaemonClient({
		...config,
		clientId: config.clientId ?? createGeneratedClientId(),
		clientType: "cli"
	});
	const api = createPaseoApi(daemonClient);
	return {
		...api,
		connect: () => daemonClient.connect(),
		close: async () => {
			try {
				await api.dispose();
			} finally {
				await daemonClient.close();
			}
		},
		ensureConnected: () => daemonClient.ensureConnected(),
		getConnectionState: () => daemonClient.getConnectionState()
	};
}
function toDaemonAgentCreateOptions(options, placement, serverId) {
	const { config: agentConfig, cwd, parent, title, prompt, ...requestOptions } = options;
	const { provider: providerModel, options: providerOptions, ...runtimeConfig } = agentConfig;
	const { provider, model } = parseProviderModel(providerModel);
	const relationship = parent ? encodeParent(parent, serverId) : {};
	return {
		...requestOptions,
		config: {
			...runtimeConfig,
			provider,
			model,
			cwd: placement?.cwd ?? cwd,
			...title !== void 0 ? { title } : {},
			...providerOptions !== void 0 ? { providerOptions } : {}
		},
		...placement ? { workspaceId: placement.workspaceId } : {},
		...parent ? {
			...relationship,
			labels: {
				...requestOptions.labels,
				...relationship.labels
			}
		} : {},
		...prompt !== void 0 ? { initialPrompt: prompt } : {}
	};
}
function createPaseoApi(daemonClient, scopeOptions) {
	const handles = /* @__PURE__ */ new Set();
	const agentListeners = /* @__PURE__ */ new Set();
	const workspaceListeners = /* @__PURE__ */ new Set();
	const lifetime = new AbortController();
	const own = (create) => {
		if (lifetime.signal.aborted) throw new Error("Paseo API is disposed");
		const handle = create();
		handles.add(handle);
		const release = handle.release.bind(handle);
		handle.release = async () => {
			await release();
			handles.delete(handle);
		};
		return handle;
	};
	const listenAgents = (handler) => {
		if (lifetime.signal.aborted) throw new Error("Paseo API is disposed");
		agentListeners.add(handler);
		return () => {
			agentListeners.delete(handler);
		};
	};
	const listenWorkspaces = (handler) => {
		if (lifetime.signal.aborted) throw new Error("Paseo API is disposed");
		workspaceListeners.add(handler);
		return () => {
			workspaceListeners.delete(handler);
		};
	};
	const createAgentHandle = createAgentHandleFactory(daemonClient, listenAgents, (agentId, handler) => own(() => daemonClient.subscribeAgentTimeline(agentId, handler)));
	const createAgent = async (options, placement) => {
		const agent = await daemonClient.createAgent(toDaemonAgentCreateOptions(options, placement, daemonClient.getLastServerInfoMessage()?.serverId));
		return createAgentHandle(agent);
	};
	const terminals = createTerminalActions(daemonClient, async (workspaceId) => {
		const workspace = await createWorkspaceHandle(workspaceId).refresh();
		if (!workspace?.workspaceDirectory) throw new Error(`Workspace ${workspaceId} is not active or has no available directory`);
		return workspace.workspaceDirectory;
	});
	const createWorkspaceHandle = createWorkspaceHandleFactory(daemonClient, createAgent, terminals, listenWorkspaces);
	let disposal = null;
	const dispose = () => {
		if (disposal) return disposal;
		lifetime.abort();
		scopeOptions?.signal?.removeEventListener("abort", abort);
		agentListeners.clear();
		workspaceListeners.clear();
		disposal = Promise.allSettled([...handles].map((handle) => handle.release())).then((results) => {
			handles.clear();
			const failures = results.flatMap((result) => result.status === "rejected" ? [result.reason] : []);
			if (failures.length) throw new AggregateError(failures, "Failed to release API subscriptions");
		});
		return disposal;
	};
	const abort = () => {
		dispose().catch((error) => console.error("API subscription cleanup failed", error));
	};
	if (scopeOptions?.signal?.aborted) abort();
	else scopeOptions?.signal?.addEventListener("abort", abort, { once: true });
	const observeEvents = (events, options) => own(() => daemonClient.observeEvents(events, options));
	const subscribeEvent = (event, update) => {
		const observation = observeEvents([event]);
		observation.subscribe({
			snapshot: () => {},
			update
		});
		return () => {
			observation.release().catch((error) => console.error("Event subscription cleanup failed", error));
		};
	};
	async function listWorkspaces(options) {
		if (!options?.subscribe) return daemonClient.fetchWorkspaces(options);
		if (options.subscribe.subscriptionId !== void 0) throw new Error("Subscription IDs are assigned by the host");
		const subscription = own(() => daemonClient.observeWorkspaces(options));
		subscription.subscribe({
			snapshot: () => {},
			update: (message) => {
				if (message.type === "workspace_update") for (const listener of workspaceListeners) listener(message.payload);
			}
		});
		return {
			...await subscription.ready,
			subscription
		};
	}
	async function listAgents(options) {
		if (!options?.subscribe) return daemonClient.fetchAgents(options);
		if (options.subscribe.subscriptionId !== void 0) throw new Error("Subscription IDs are assigned by the host");
		const subscription = own(() => daemonClient.observeAgents(options));
		subscription.subscribe({
			snapshot: () => {},
			update: (message) => {
				if (message.type === "agent_update") for (const listener of agentListeners) listener(message.payload);
			}
		});
		return {
			...await subscription.ready,
			subscription
		};
	}
	return {
		dispose,
		hosts: createHostActions(daemonClient, {
			own,
			signal: lifetime.signal,
			api: createPaseoApi
		}),
		observeEvents,
		terminals,
		projects: {
			list: (options) => daemonClient.listProjects(options),
			subscribe: (handler) => {
				return subscribeEvent("project.update", (message) => {
					if (message.type === "project.update") handler(message.payload);
				});
			}
		},
		workspaces: {
			list: listWorkspaces,
			ref: (workspace) => createWorkspaceHandle(workspace),
			open: (input, requestId) => openWorkspace(daemonClient, createWorkspaceHandle, input, requestId),
			create: async ({ requestId, agent, ...options }) => {
				const result = await daemonClient.createWorkspace({
					...options,
					...agent ? { agent: toDaemonAgentCreateOptions(agent, void 0, daemonClient.getLastServerInfoMessage()?.serverId) } : {}
				}, requestId);
				if (result.error || !result.workspace) throw new Error(result.error ?? "The daemon did not create a workspace");
				return createWorkspaceHandle(result.workspace);
			},
			archive: (workspace, requestId) => daemonClient.archiveWorkspace(resolveWorkspaceId(workspace), requestId),
			subscribe: listenWorkspaces
		},
		agents: {
			list: listAgents,
			ref: (agent) => createAgentHandle(agent),
			create: (options) => createAgent(options),
			subscribe: listenAgents
		},
		providers: {
			listModels: (provider, options) => daemonClient.listProviderModels(provider, options),
			listModes: (provider, options) => daemonClient.listProviderModes(provider, options),
			listFeatures: ({ provider: providerModel, ...draftConfig }, options) => {
				const { provider, model } = parseProviderModel(providerModel);
				return daemonClient.listProviderFeatures({
					...draftConfig,
					provider,
					model
				}, options);
			},
			listAvailable: (options) => daemonClient.listAvailableProviders(options),
			snapshot: (options) => daemonClient.getProvidersSnapshot(options),
			waitForReady: (options) => waitForProvidersReady(daemonClient, observeEvents(["providers_snapshot_update"]), lifetime.signal, options),
			refresh: (options) => daemonClient.refreshProvidersSnapshot(options),
			diagnostic: (provider, options) => daemonClient.getProviderDiagnostic(provider, options),
			listUsage: (options) => listProviderUsage(daemonClient, options),
			subscribe: (handler) => {
				return subscribeEvent("providers_snapshot_update", (message) => {
					if (message.type === "providers_snapshot_update") handler(message.payload);
				});
			}
		},
		config: {
			get: (requestId) => daemonClient.getDaemonConfig(requestId),
			patch: (patch, requestId) => daemonClient.patchDaemonConfig(patch, requestId)
		}
	};
}
function createWorkspaceHandleFactory(daemonClient, createAgent, terminals, listen) {
	return (workspace) => {
		const id = typeof workspace === "string" ? workspace : workspace.id;
		let current = typeof workspace === "string" ? null : workspace;
		const refresh = async (options) => {
			let cursor;
			let requestId = options?.requestId;
			const filter = daemonClient.supportsBackgroundWorkspaces() ? { includeBackground: true } : {};
			do {
				const result = await daemonClient.fetchWorkspaces({
					requestId,
					filter,
					page: {
						limit: 200,
						...cursor ? { cursor } : {}
					}
				});
				const match = result.entries.find((entry) => entry.id === id);
				if (match) {
					current = match;
					return current;
				}
				cursor = result.pageInfo.nextCursor ?? void 0;
				requestId = void 0;
			} while (cursor);
			current = null;
			return current;
		};
		return {
			id,
			get projectId() {
				return current?.projectId ?? null;
			},
			get directory() {
				return current?.workspaceDirectory ?? null;
			},
			get name() {
				return current?.name ?? null;
			},
			get status() {
				return current?.status ?? null;
			},
			agents: { create: async (options) => {
				const snapshot = current ?? await refresh();
				if (!snapshot?.workspaceDirectory) throw new Error(`Workspace ${id} has no available directory`);
				return createAgent({
					...options,
					cwd: snapshot.workspaceDirectory
				}, {
					workspaceId: id,
					cwd: snapshot.workspaceDirectory
				});
			} },
			terminals: {
				create: (options) => terminals.create({
					...options,
					workspaceId: id
				}),
				list: (options) => terminals.list({
					...options,
					workspaceId: id
				})
			},
			current: () => current,
			refresh,
			setTitle: (title, requestId) => daemonClient.setWorkspaceTitle(id, title, requestId),
			archive: async (requestId) => {
				const result = await daemonClient.archiveWorkspace(id, requestId);
				if (current) current = {
					...current,
					archivingAt: result.archivedAt
				};
				return result;
			},
			subscribe: (handler) => listen((update) => {
				if (update.kind === "upsert" && update.workspace.id === id) {
					current = update.workspace;
					handler(update);
				}
				if (update.kind === "remove" && update.id === id) handler(update);
			})
		};
	};
}
function createAgentHandleFactory(daemonClient, listen, subscribeTimeline) {
	return (agent) => {
		const id = typeof agent === "string" ? agent : agent.id;
		let current = typeof agent === "string" ? null : agent;
		let serverId = daemonClient.getLastServerInfoMessage()?.serverId;
		return {
			id,
			get address() {
				serverId ?? (serverId = daemonClient.getLastServerInfoMessage()?.serverId);
				if (!serverId) throw new Error("Connect to a host before obtaining an agent address");
				return {
					serverId,
					agentId: id
				};
			},
			timeline: {
				append: (item) => daemonClient.appendAgentTimelineItem(id, item),
				refetch: async (options) => {
					const result = await daemonClient.fetchAgentTimeline(id, options);
					if (result.agent) current = result.agent;
					return result;
				},
				subscribe: (handler) => subscribeTimeline(id, (message) => {
					switch (message.type) {
						case "agent_stream": return handler(message.payload);
						case "agent.timeline.subscription_restored": return handler({
							agentId: id,
							subscriptionId: message.payload.subscriptionId,
							event: { type: "subscription_restored" }
						});
						case "agent.timeline.error": return handler({
							agentId: id,
							event: {
								type: "error",
								error: message.payload.error
							}
						});
						case "agent.timeline.replacement": return handler({
							agentId: id,
							event: {
								type: "replacement",
								epoch: message.payload.epoch
							}
						});
					}
				})
			},
			get workspaceId() {
				return current?.workspaceId ?? null;
			},
			get cwd() {
				return current?.cwd ?? null;
			},
			get status() {
				return current?.status ?? null;
			},
			get capabilities() {
				return current?.capabilities ?? null;
			},
			get availableModes() {
				return current?.availableModes ?? null;
			},
			get pendingPermissions() {
				return current?.pendingPermissions ?? null;
			},
			get activeTurn() {
				return current?.activeTurn ?? null;
			},
			get lastUsage() {
				return current?.lastUsage ?? null;
			},
			get lastError() {
				return current?.lastError ?? null;
			},
			get features() {
				return current?.features ?? null;
			},
			get runtimeInfo() {
				return current?.runtimeInfo ?? null;
			},
			get archivedAt() {
				return current?.archivedAt ?? null;
			},
			current: () => current,
			refresh: async (requestId) => {
				const result = await daemonClient.fetchAgent({
					agentId: id,
					requestId
				});
				current = result?.agent ?? null;
				return result;
			},
			reload: async (options) => {
				await daemonClient.refreshAgent(id, options?.requestId);
				const result = await daemonClient.fetchAgent({ agentId: id });
				current = result?.agent ?? null;
				return result;
			},
			send: async (text, options) => {
				await daemonClient.sendAgentMessage(id, text, options);
			},
			respondToPermission: async ({ requestId, response }) => {
				await daemonClient.respondToPermission(id, requestId, response);
			},
			run: async (text, options) => {
				const { timeoutMs, ...sendOptions } = options ?? {};
				await daemonClient.sendAgentMessage(id, text, sendOptions);
				const result = await daemonClient.waitForFinish(id, timeoutMs ?? DEFAULT_WAIT_FOR_FINISH_MS);
				if (result.final) current = result.final;
				return result;
			},
			waitForFinish: async (timeoutMs) => {
				const result = await daemonClient.waitForFinish(id, timeoutMs ?? DEFAULT_WAIT_FOR_FINISH_MS);
				if (result.final) current = result.final;
				return result;
			},
			commands: (options) => daemonClient.listCommands({
				agentId: id,
				...options
			}),
			archive: async () => {
				const result = await daemonClient.archiveAgent(id);
				if (current) current = {
					...current,
					archivedAt: result.archivedAt
				};
				return result;
			},
			detach: async () => {
				await daemonClient.detachAgent(id);
			},
			subscribe: (handler) => listen((update) => {
				if (update.kind === "upsert" && update.agent.id === id) {
					current = update.agent;
					handler(update);
				}
				if (update.kind === "remove" && update.agentId === id) handler(update);
			})
		};
	};
}
async function openWorkspace(daemonClient, createWorkspaceHandle, input, requestId) {
	const options = typeof input === "string" ? {
		cwd: input,
		requestId
	} : input;
	const result = await daemonClient.openProject(options.cwd, options.requestId);
	if (result.error || !result.workspace) throw new Error(result.error ?? `The daemon did not open a workspace for ${options.cwd}`);
	return createWorkspaceHandle(result.workspace);
}
function resolveWorkspaceId(workspace) {
	return typeof workspace === "string" ? workspace : workspace.id;
}
function encodeParent(parent, serverId) {
	if (typeof parent === "string") return { callerAgentId: parent };
	const address = "address" in parent ? parent.address : parent;
	if (!serverId) throw new Error("Connect to a host before creating a child");
	return address.serverId === serverId ? {
		callerAgentId: address.agentId,
		labels: parentAddressLabels(address)
	} : { labels: parentAddressLabels(address) };
}
function parseProviderModel(selection) {
	const separator = selection.indexOf("/");
	if (separator <= 0 || separator === selection.length - 1) throw new Error("Expected config.provider in \"provider/model\" format");
	return {
		provider: selection.slice(0, separator),
		model: selection.slice(separator + 1)
	};
}
function listProviderUsage(daemonClient, options) {
	daemonClient.ensureConnected();
	if (daemonClient.getLastServerInfoMessage()?.features?.providerUsageList !== true) return Promise.reject(/* @__PURE__ */ new Error("Update the host to list provider usage."));
	return daemonClient.listProviderUsage(options);
}
async function waitForProvidersReady(daemonClient, observation, signal, options = {}) {
	const { timeoutMs = 6e4, ...snapshotOptions } = options;
	try {
		await observation.ready;
		if (signal.aborted) throw new Error("Paseo API is disposed");
		return await new Promise((resolve, reject) => {
			let settled = false;
			let requestId = null;
			let snapshotCwd;
			const pendingUpdates = /* @__PURE__ */ new Map();
			let latestEntries = [];
			const cleanup = () => {
				clearTimeout(timeout);
				unsubscribe();
				signal.removeEventListener("abort", abort);
			};
			const finish = (snapshot) => {
				if (settled) return;
				settled = true;
				cleanup();
				resolve(snapshot);
			};
			const fail = (error) => {
				if (settled) return;
				settled = true;
				cleanup();
				reject(error instanceof Error ? error : new Error(String(error)));
			};
			const updateMatches = (update) => update.cwd === snapshotCwd;
			const unsubscribe = observation.subscribe({
				snapshot: () => {},
				update: (message) => {
					if (message.type !== "providers_snapshot_update") return;
					const update = message.payload;
					if (!requestId) {
						pendingUpdates.set(update.cwd, update);
						return;
					}
					if (!updateMatches(update)) return;
					latestEntries = update.entries;
					if (update.entries.some((entry) => entry.status === "loading")) return;
					finish({
						...update,
						requestId
					});
				}
			});
			const abort = () => fail(/* @__PURE__ */ new Error("Paseo API is disposed"));
			signal.addEventListener("abort", abort, { once: true });
			const timeout = setTimeout(() => {
				const loading = latestEntries.filter((entry) => entry.status === "loading").map((entry) => entry.provider).join(", ");
				fail(/* @__PURE__ */ new Error(loading ? `Timed out waiting for providers: ${loading}` : "Timed out waiting for provider discovery"));
			}, timeoutMs);
			daemonClient.getProvidersSnapshot(snapshotOptions).then((snapshot) => {
				requestId = snapshot.requestId;
				snapshotCwd = snapshot.cwd;
				latestEntries = snapshot.entries;
				if (!snapshot.entries.some((entry) => entry.status === "loading")) {
					finish(snapshot);
					return;
				}
				const pendingUpdate = pendingUpdates.get(snapshotCwd);
				if (pendingUpdate && !pendingUpdate.entries.some((entry) => entry.status === "loading")) finish({
					...pendingUpdate,
					requestId
				});
			}).catch(fail);
		});
	} finally {
		await observation.release();
	}
}
function createGeneratedClientId() {
	return `paseo-sdk-${typeof globalThis.crypto?.randomUUID === "function" ? globalThis.crypto.randomUUID() : Math.random().toString(36).slice(2)}`;
}
export { createPaseoApi, createPaseoClient };
