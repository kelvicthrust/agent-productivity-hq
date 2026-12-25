import { Button } from '@astryxdesign/core/Button';
import { Popover } from '@astryxdesign/core/Popover';
import { useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { cx } from '../lib/cx';
import { manageConnection, switchMachine, type Machine } from '../lib/orcaConnection';

// The app bar's small control height to look at; on a phone a pseudo-element keeps a 44px area to touch.
const TRIGGER = [
  'relative h-[var(--control-h-sm)] min-h-0 min-w-0 max-w-[14rem] rounded-sm px-2 [&>*]:min-w-0',
  "max-[719px]:before:absolute max-[719px]:before:inset-x-0 max-[719px]:before:top-1/2 max-[719px]:before:h-11 max-[719px]:before:-translate-y-1/2 max-[719px]:before:content-['']",
].join(' ');

/** One row of the menu. A long name wraps here; only the closed button cuts it short. */
function Row({
  current = false,
  onClick,
  children,
}: {
  current?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-current={current || undefined}
      onClick={onClick}
      className={cx(
        'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-label font-semibold min-[720px]:min-h-9',
        current ? 'bg-selection-surface text-action' : 'text-ink hover:bg-sunken',
      )}
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
      {current && <Icon name="check" />}
    </button>
  );
}

/** The app bar's Mac picker. Choosing anything but the current Mac ends this session first. */
export function MachineSwitcher({ id, machines }: { id: string; machines: Machine[] }) {
  const [open, setOpen] = useState(false);
  const name = machines.find((machine) => machine.id === id)?.label ?? 'All machines';
  const choose = (next?: string) => {
    setOpen(false);
    if (next !== id) switchMachine(next);
  };
  return (
    // The track lets the button shrink in the app bar and otherwise fit the current name.
    <div className="grid min-w-0 grid-cols-[minmax(0,max-content)]">
      <Popover
        isOpen={open}
        onOpenChange={setOpen}
        label="Switch machine"
        width={280}
        padding={0}
        placement="below"
        alignment="start"
        content={
          <div>
            <ul className="max-h-[min(20rem,50dvh)] overflow-y-auto overscroll-contain p-1">
              <li>
                <Row onClick={() => choose()}>All machines</Row>
              </li>
              {machines.map((machine) => (
                <li key={machine.id}>
                  <Row current={machine.id === id} onClick={() => choose(machine.id)}>
                    {machine.label}
                    {machine.local && machine.label !== 'This Mac' && (
                      <>
                        {' '}
                        <span className={cx('text-caption', machine.id !== id && 'text-ink-muted')}>
                          This Mac
                        </span>
                      </>
                    )}
                  </Row>
                </li>
              ))}
            </ul>
            <div className="border-t border-border p-1">
              <Row
                onClick={() => {
                  setOpen(false);
                  manageConnection();
                }}
              >
                Manage access
              </Row>
            </div>
          </div>
        }
      >
        <Button label={`Switch machine: ${name}`} size="sm" variant="secondary" className={TRIGGER}>
          <span className="flex min-w-0 items-center gap-1.5 text-label font-semibold text-ink">
            <span className="min-w-0 truncate" title={name}>
              {name}
            </span>
            <Icon name="chevronDown" className="text-ink-muted" />
          </span>
        </Button>
      </Popover>
    </div>
  );
}
