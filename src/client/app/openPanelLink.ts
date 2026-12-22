import { orcaFrame } from '../lib/orcaPanel';

// Include links inside dialogs rendered in portals. Orca needs the user's original click gesture.
export function openPanelLink(event: MouseEvent) {
  if (event.defaultPrevented || !(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[target="_blank"][href]');
  if (!link) return;
  event.preventDefault();
  if (link.protocol === 'https:' && !link.username && !link.password) {
    void orcaFrame()
      ?.shell?.openExternal(link.href)
      .catch(() => {
        // Leave the link available to copy or retry if the host refuses it.
      });
  }
}
