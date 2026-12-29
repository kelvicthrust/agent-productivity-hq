import "../chunks/rolldown-runtime.js";
// src/server/lib/child-environment.js
var excludedPrefix = /^(?:(?:ANTIGRAVITY|GEMINI|GOOGLE_CLOUD|GOOGLE_OAUTH|VERTEX|GCLOUD|CLOUDSDK)_|GOOGLE_GENAI|GOOGLE_GENERATIVE_AI)/;
function childEnvironment(env = process.env) {
	return Object.fromEntries(Object.entries(env).filter(([name]) => name !== "ELECTRON_RUN_AS_NODE" && name !== "GOOGLE_API_KEY" && name !== "GOOGLE_APPLICATION_CREDENTIALS" && !excludedPrefix.test(name)));
}
export { childEnvironment };
