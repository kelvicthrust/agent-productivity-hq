// The launcher can run before its packaged dashboard runtime starts.
// Keep these exclusions aligned with src/server/lib/child-environment.ts.
const excludedPrefix =
  /^(?:(?:ANTIGRAVITY|GEMINI|GOOGLE_CLOUD|GOOGLE_OAUTH|VERTEX|GCLOUD|CLOUDSDK)_|GOOGLE_GENAI|GOOGLE_GENERATIVE_AI)/;

export function childEnvironment(env = process.env) {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([name]) =>
        name !== 'GOOGLE_API_KEY' &&
        name !== 'GOOGLE_APPLICATION_CREDENTIALS' &&
        !excludedPrefix.test(name),
    ),
  );
}
