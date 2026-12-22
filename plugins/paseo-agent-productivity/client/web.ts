import { nunito } from './native-nunito.generated.ts';

const family = 'Agent HQ Nunito';
export const dashboardDisplayFont = `"${family}", ui-rounded, system-ui`;

let initialized = false;

/** Paseo plugins can register the web font through the platform's font set. */
export function loadDashboardFont() {
  if (initialized) return;
  const browser = globalThis as typeof globalThis & {
    document?: { fonts?: { add(font: object): void } };
    FontFace?: new (
      family: string,
      source: string,
      options: { weight: string; display: string },
    ) => object;
  };
  if (!browser.document?.fonts || !browser.FontFace) return;
  browser.document.fonts.add(
    new browser.FontFace(family, `url(data:font/woff2;base64,${nunito})`, {
      weight: '600 800',
      display: 'swap',
    }),
  );
  initialized = true;
}

const FOCUS_STYLE_ID = 'agent-hq-focus-ring';
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/**
 * Matches the dashboard's keyboard focus ring (`globals.css`: 2px solid `--color-focus`, 2px offset)
 * scoped to the plugin's own root so Paseo's host chrome is unaffected.
 */
export function syncFocusRing(focusColor: string) {
  if (!HEX_COLOR.test(focusColor)) return;
  const doc = (
    globalThis as typeof globalThis & {
      document?: {
        head?: { appendChild(node: unknown): void };
        getElementById?(id: string): { id: string; textContent: string | null } | null;
        createElement?(tag: string): { id: string; textContent: string | null };
      };
    }
  ).document;
  if (!doc?.head || !doc.getElementById || !doc.createElement) return;
  const css =
    `[data-testid="agent-hq-app"] :focus,[data-testid="agent-hq-surface"] :focus{outline:none;}` +
    `[data-testid="agent-hq-app"] :focus-visible,[data-testid="agent-hq-surface"] :focus-visible{outline:2px solid ${focusColor};outline-offset:2px;border-radius:6px !important;}`;
  let style = doc.getElementById(FOCUS_STYLE_ID);
  if (!style) {
    style = doc.createElement('style');
    style.id = FOCUS_STYLE_ID;
    doc.head.appendChild(style);
  }
  if (style.textContent !== css) style.textContent = css;
}
