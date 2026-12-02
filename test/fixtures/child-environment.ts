export const excludedChildVariables = [
  'ANTIGRAVITY_LOCAL_SERVER_ADDRESS',
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'GOOGLE_CLOUD_PROJECT',
  'GOOGLE_GENAI',
  'GOOGLE_GENAI_USE_VERTEXAI',
  'GOOGLE_GENERATIVE_AI',
  'GOOGLE_GENERATIVE_AI_API_KEY',
  'GOOGLE_OAUTH_ACCESS_TOKEN',
  'VERTEX_PROJECT',
  'GCLOUD_PROJECT',
  'CLOUDSDK_CONFIG',
] as const;

export const excludedChildEnvironment = Object.fromEntries(
  excludedChildVariables.map((name) => [name, 'synthetic-value']),
);

export const checkChildEnvironmentInShell = excludedChildVariables
  .map((name) => `[ -z "\${${name}+set}" ]`)
  .join(' && ');

export const childEnvironmentProbe = `process.stdout.write(JSON.stringify({
  excluded: ${JSON.stringify(excludedChildVariables)}.filter((name) => name in process.env),
  codexHome: process.env.CODEX_HOME,
}) + '\\n');`;
