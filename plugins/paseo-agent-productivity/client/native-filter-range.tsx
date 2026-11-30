import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Platform, View } from 'react-native';
import { formatDayLong } from '../shared/reporting-dates.ts';
import {
  addDays,
  checkCustomRange,
  monthEnd,
  monthStart,
  weekStart,
  type FilterContext,
  type Period,
  type PeriodPreset,
} from '../shared/reporting-filters.ts';
import { NativeActions, NativeButton, NativeProblem, NativeText, useColors } from './native-ui.tsx';

type Range = { start: string; end: string };
const fields = [
  ['start', 'From'],
  ['end', 'To'],
] as const;
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const arrowSteps: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};
const monthLabel = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function Calendar({
  value,
  context,
  onSelect,
}: {
  value: string;
  context: FilterContext;
  onSelect(date: string): void;
}) {
  const colors = useColors();
  const [preferredDay, setCursor] = useState(value);
  const cursor =
    preferredDay < context.lookbackStart
      ? context.lookbackStart
      : preferredDay > context.today
        ? context.today
        : preferredDay;
  const dayTrigger = useRef<View>(null);
  const focusOnMove = useRef(false);
  const month = monthStart(cursor);
  const end = monthEnd(month);
  const firstCell = weekStart(month);
  const label = monthLabel.format(new Date(month));
  const dayCell = { width: '14.2857%', alignItems: 'stretch' } as const;
  const web = Platform.OS === 'web';

  useLayoutEffect(() => {
    if (focusOnMove.current) {
      focusOnMove.current = false;
      dayTrigger.current?.focus();
    }
  }, [cursor]);

  function moveByKey(event: KeyboardEvent) {
    const step = arrowSteps[event.key];
    if (step === undefined || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    event.preventDefault();
    const next = addDays(cursor, step);
    if (next < context.lookbackStart || next > context.today) return;
    focusOnMove.current = true;
    setCursor(next);
  }

  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <NativeButton
          label="Previous month"
          icon="ChevronLeft"
          iconOnly
          variant="ghost"
          disabled={month <= monthStart(context.lookbackStart)}
          onPress={() => {
            const prior = monthStart(addDays(month, -1));
            setCursor(prior < context.lookbackStart ? context.lookbackStart : prior);
          }}
        />
        <NativeText heading announce>
          {label}
        </NativeText>
        <NativeButton
          label="Next month"
          icon="ChevronRight"
          iconOnly
          variant="ghost"
          disabled={month >= monthStart(context.today)}
          onPress={() => setCursor(addDays(end, 1))}
        />
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          borderBottomWidth: 1,
          borderColor: colors.border,
        }}
      >
        {weekdays.map((day) => (
          <NativeText
            key={day}
            tone="foregroundMuted"
            size={12}
            style={{ width: dayCell.width, textAlign: 'center' }}
          >
            {day}
          </NativeText>
        ))}
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        {...(web ? { onKeyDown: moveByKey } : {})}
        style={{ flexDirection: 'row', flexWrap: 'wrap' }}
      >
        {Array.from({ length: 42 }, (_, offset) => {
          const date = addDays(firstCell, offset);
          if (date > end) return null;
          return (
            <View key={date} style={dayCell}>
              {date >= month && (
                <NativeButton
                  ref={date === cursor ? dayTrigger : null}
                  tabIndex={web ? (date === cursor ? 0 : -1) : undefined}
                  label={String(Number(date.slice(8)))}
                  accessibilityLabel={formatDayLong(date)}
                  selected={date === value}
                  selectionRole="radio"
                  variant="ghost"
                  disabled={date < context.lookbackStart || date > context.today}
                  onPress={() => onSelect(date)}
                  style={{ alignSelf: 'stretch', paddingHorizontal: 0 }}
                />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function NativeFilterRange({
  context,
  filters,
  period,
  presets,
  onPreset,
  onApply,
  onCancel,
}: {
  context: FilterContext;
  filters: Range;
  period: Period;
  presets: ReadonlyArray<readonly [PeriodPreset, string]>;
  onPreset(preset: PeriodPreset): void;
  onApply(range: Range): void;
  onCancel(): void;
}) {
  const [draft, setDraft] = useState({
    start: filters.start > context.today ? context.today : filters.start,
    end: filters.end > context.today ? context.today : filters.end,
  });
  const [field, setField] = useState<keyof Range>();
  const [problem, setProblem] = useState<string>();
  const fromTrigger = useRef<View>(null);
  const toTrigger = useRef<View>(null);

  function apply() {
    const check = checkCustomRange(draft.start, draft.end, context);
    if (check.ok) {
      onApply(draft);
      return;
    }
    setProblem(
      check.reason === 'order'
        ? 'The start date must be on or before the end date.'
        : `Choose dates between ${formatDayLong(context.lookbackStart)} and today.`,
    );
  }

  return (
    <View style={{ gap: 10 }}>
      <NativeText heading size={13}>
        Quick ranges
      </NativeText>
      <NativeActions>
        {presets.map(([key, label]) => (
          <NativeButton
            key={key}
            label={label}
            selectionRole="radio"
            selected={period === key}
            onPress={() => onPreset(key)}
          />
        ))}
      </NativeActions>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {fields.map(([key, label]) => (
          <View key={key} style={{ flexBasis: 110, flexGrow: 1, gap: 4 }}>
            <NativeText heading size={13}>
              {label}
            </NativeText>
            <NativeButton
              ref={key === 'start' ? fromTrigger : toTrigger}
              label={formatDayLong(draft[key])}
              accessibilityLabel={`${label}, ${formatDayLong(draft[key])}`}
              expanded={key === field}
              icon="CalendarDays"
              onPress={() => setField(key === field ? undefined : key)}
              style={{ alignSelf: 'stretch' }}
            />
          </View>
        ))}
      </View>
      {field && (
        <Calendar
          key={field}
          value={draft[field]}
          context={context}
          onSelect={(date) => {
            setDraft({ ...draft, [field]: date });
            setProblem(undefined);
            setField(undefined);
            (field === 'start' ? fromTrigger : toTrigger).current?.focus?.();
          }}
        />
      )}
      <NativeProblem message={problem} />
      <NativeText tone="foregroundMuted" size={12}>
        Up to 12 months back, from {formatDayLong(context.lookbackStart)}.
      </NativeText>
      <NativeActions trailing>
        <NativeButton label="Cancel" onPress={onCancel} />
        <NativeButton label="Apply" primary onPress={apply} />
      </NativeActions>
    </View>
  );
}
