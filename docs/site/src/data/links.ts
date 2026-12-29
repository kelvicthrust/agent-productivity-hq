// Public destinations used across the site. Keep these in step with the README.
export const REPO = 'https://github.com/kelvicthrust/agent-productivity-hq';
export const links = {
  repo: REPO,
  readme: `${REPO}#readme`,
  setup: `${REPO}/blob/main/docs/delivery/setup.md`,
  orcaPlugin: 'https://orca.dev/plugins/kelvicthrust/agent-productivity-hq',
  paseoSetup: `${REPO}/blob/main/docs/delivery/setup.md#open-agent-hq-from-paseo-desktop`,
  agentSetup: `${REPO}/blob/main/docs/delivery/agent-setup.md`,
  dataSources: `${REPO}/blob/main/docs/tech/data-and-sources.md`,
  antigravitySupport: `${REPO}/blob/main/docs/product/antigravity-support.md`,
  releases: `${REPO}/releases`,
  license: `${REPO}/blob/main/LICENSE`,
  npm: 'https://www.npmjs.com/package/@kelvicthrust/agent-productivity-hq',
  paseoPlugin: 'https://paseo.sh/plugins/kelvicthrust/agent-productivity',
  paseo: 'https://paseo.sh',
};
export const installCommand = 'npx --yes @kelvicthrust/agent-productivity-hq';
export const agentPrompt =
  'Install and open Agent Productivity HQ on the Mac that holds my agent activity. Follow https://raw.githubusercontent.com/kelvicthrust/agent-productivity-hq/main/docs/delivery/agent-setup.md and give me the dashboard URL.';
