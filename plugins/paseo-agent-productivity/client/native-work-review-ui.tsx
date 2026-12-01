import { Modal } from '@getpaseo/plugin/client/ui';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import {
  NativeAppearance,
  NativeButton,
  NativeText,
  useColors,
  useDashboardLayout,
  usePalette,
} from './native-ui.tsx';

export function NativeReviewButton({ style, ...props }: ComponentProps<typeof NativeButton>) {
  const { compact } = useDashboardLayout();
  return (
    <NativeButton
      {...props}
      style={[
        { minHeight: compact ? 44 : 28, paddingVertical: 3 },
        !props.selected && !props.primary && { backgroundColor: 'transparent' },
        style,
      ]}
    />
  );
}

export function NativeReviewLink({ label, onPress }: { label: string; onPress(): void }) {
  const { compact } = useDashboardLayout();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={{ minHeight: compact ? 44 : undefined, maxWidth: '100%', justifyContent: 'center' }}
    >
      <NativeText
        tone="accent"
        size={13}
        style={{ fontWeight: '600', lineHeight: 18, textDecorationLine: 'underline' }}
      >
        {label}
      </NativeText>
    </Pressable>
  );
}

export function NativeReviewListItem({ children }: { children: ReactNode }) {
  const colors = usePalette();
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: 20 }}>
        <View
          style={{
            marginStart: 4,
            marginTop: 8,
            width: 5,
            height: 5,
            borderRadius: 3,
            backgroundColor: colors.text,
          }}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

export function NativeReviewGroup({
  children,
  divided = true,
}: {
  children: ReactNode;
  divided?: boolean;
}) {
  const colors = usePalette();
  return (
    <View
      style={[
        { gap: 4 },
        divided && { borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 12 },
      ]}
    >
      {children}
    </View>
  );
}

export function NativeReviewVersion({
  version,
  options,
  onChange,
}: {
  version: number | undefined;
  options: number[];
  onChange(version?: number): void;
}) {
  const colors = usePalette();
  const layout = useDashboardLayout();
  const { compact, web } = layout;
  const theme = useColors();
  const [open, setOpen] = useState(false);
  const versions = options.toSorted((a, b) => b - a);
  const label = version === undefined ? 'Latest version' : `Version ${version}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
      <NativeText size={13} style={{ fontWeight: '600' }}>
        Review version
      </NativeText>
      {web ? (
        <select
          aria-label="Review version"
          value={version ?? ''}
          onChange={({ currentTarget }) => {
            const { value } = currentTarget as typeof currentTarget & { value: string };
            onChange(value ? Number(value) : undefined);
          }}
          style={{
            border: `1px solid ${colors['control-border']}`,
            borderRadius: 8,
            backgroundColor: colors.surface,
            color: colors.text,
            padding: '4px 8px',
            font: '400 14px/20px system-ui',
            minHeight: compact ? 44 : undefined,
            maxWidth: '100%',
          }}
        >
          <option value="">Latest version</option>
          {versions.map((number) => (
            <option key={number} value={number}>
              Version {number}
            </option>
          ))}
        </select>
      ) : (
        <NativeReviewButton
          label={label}
          accessibilityLabel={`Review version: ${label}`}
          expanded={open}
          icon="ChevronDown"
          onPress={() => setOpen(true)}
        />
      )}
      {open && (
        <Modal title="Review version" open onOpenChange={setOpen}>
          <Modal.Content style={{ backgroundColor: colors.surface }}>
            <NativeAppearance colors={theme} layout={layout}>
              {[undefined, ...versions].map((number) => (
                <NativeReviewButton
                  key={number ?? 'latest'}
                  label={number === undefined ? 'Latest version' : `Version ${number}`}
                  selected={number === version}
                  selectionRole="radio"
                  onPress={() => {
                    setOpen(false);
                    onChange(number);
                  }}
                />
              ))}
            </NativeAppearance>
          </Modal.Content>
        </Modal>
      )}
    </View>
  );
}
