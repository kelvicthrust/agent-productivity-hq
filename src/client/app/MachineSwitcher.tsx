import { manageConnection, switchMachine, type Machine } from '../lib/orcaConnection';

/** The app bar's Mac picker. Choosing anything but the current Mac ends this session first. */
export function MachineSwitcher({ id, machines }: { id: string; machines: Machine[] }) {
  return (
    <select
      aria-label="Switch machine"
      title={machines.find((machine) => machine.id === id)?.label}
      value={id}
      onChange={(event) => {
        const { value } = event.target;
        if (value === 'manage') manageConnection();
        else switchMachine(value || undefined);
      }}
      className="min-h-11 min-w-0 max-w-[14rem] cursor-pointer truncate rounded-sm border border-control-border bg-surface px-1 text-label font-semibold text-ink min-[400px]:px-2"
    >
      <option value="">All machines</option>
      <optgroup label="Machines">
        {machines.map((machine) => (
          <option key={machine.id} value={machine.id}>
            {machine.label}
            {machine.local && machine.label !== 'This Mac' ? ' (This Mac)' : ''}
          </option>
        ))}
      </optgroup>
      <optgroup label="Access">
        <option value="manage">Manage access</option>
      </optgroup>
    </select>
  );
}
