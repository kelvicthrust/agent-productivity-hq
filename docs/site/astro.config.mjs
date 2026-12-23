import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { loadPolicy } from './scripts/site-policy.mjs';

const policy = loadPolicy();
const base = policy.base;

export default defineConfig({
  // Starlight generates a sitemap when `site` is configured.
  ...(policy.indexing === 'listed' ? { site: policy.siteUrl } : {}),
  base,
  trailingSlash: 'always',
  // Fail the build when two pages, such as a hand-written and a generated page, share a route.
  prerenderConflictBehavior: 'error',
  integrations: [
    starlight({
      title: policy.title,
      description:
        'A private Mac dashboard for Codex, Claude Code, and Antigravity. See which agents need you, what merged, and where your recorded tokens went. Open HQ in Paseo or Orca.',
      favicon: '/favicon.svg',
      head: [
        ...(policy.indexing === 'unlisted'
          ? [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex,nofollow' } }]
          : []),
        {
          tag: 'link',
          attrs: { rel: 'icon', href: `${base}/favicon.png`, type: 'image/png', sizes: '256x256' },
        },
        {
          tag: 'meta',
          attrs: { property: 'og:image', content: `${policy.siteUrl}${base}/og.png` },
        },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
        { tag: 'link', attrs: { rel: 'preconnect', href: 'https://fonts.googleapis.com' } },
        {
          tag: 'link',
          attrs: { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: true },
        },
        {
          tag: 'link',
          attrs: {
            rel: 'stylesheet',
            href: 'https://fonts.googleapis.com/css2?family=Nunito:wght@600..800&family=Patrick+Hand&display=swap',
          },
        },
      ],
      customCss: ['./src/styles/theme.css'],
      components: {
        Header: './src/components/Header.astro',
        Footer: './src/components/Footer.astro',
      },
      pagefind: false,
      sidebar: [],
    }),
  ],
});
