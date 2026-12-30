import { Button } from '@astryxdesign/core/Button';
import { BrandMark } from '../components/BrandMark';
import { Icon } from '../components/Icon';
import { isOrcaBrowser } from '../lib/orcaBrowser';

/** Orca's wait before there is a page to show: the product mark over a spinner and one line, centred. */
export function OrcaLoading({ label }: { label: string }) {
  return (
    <div className="flex min-h-[85dvh] w-full flex-col items-center justify-center gap-4 px-4 text-center">
      <BrandMark className="size-12" />
      <p role="status" className="flex items-center gap-2 text-copy text-ink-muted">
        <Icon name="spinner" />
        {label}
      </p>
    </div>
  );
}

export function RouteLoading({ inline = false }: { inline?: boolean } = {}) {
  if (!inline && isOrcaBrowser()) return <OrcaLoading label="Opening dashboard…" />;
  return (
    <p role="status" className="py-3 text-copy text-ink-muted">
      Loading page…
    </p>
  );
}

export function RouteLoadError() {
  return (
    <section className="flex flex-col items-start gap-3" aria-labelledby="route-error-title">
      <h1 id="route-error-title" tabIndex={-1} className="font-display text-title-page text-ink">
        This page couldn’t load
      </h1>
      <p className="text-copy text-ink-muted">Reload to get the current version of this page.</p>
      <Button label="Reload page" variant="secondary" onClick={() => window.location.reload()}>
        Reload page
      </Button>
    </section>
  );
}
