// Apply this to the final environment at launch, after any caller overrides.
// The independently loaded Paseo launcher and legacy status line share the Google exclusions.
const excludedPrefix =
  /^(?:(?:ANTIGRAVITY|GEMINI|GOOGLE_CLOUD|GOOGLE_OAUTH|VERTEX|GCLOUD|CLOUDSDK)_|GOOGLE_GENAI|GOOGLE_GENERATIVE_AI)/;

export function childEnvironment(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([name]) =>
        name !== 'ELECTRON_RUN_AS_NODE' &&
        name !== 'GOOGLE_API_KEY' &&
        name !== 'GOOGLE_APPLICATION_CREDENTIALS' &&
        !excludedPrefix.test(name),
    ),
  );
}
