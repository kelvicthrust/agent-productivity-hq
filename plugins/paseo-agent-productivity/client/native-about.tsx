import { openExternalUrl } from '@getpaseo/plugin/client';
import { Icon, Modal } from '@getpaseo/plugin/client/ui';
import { useState, type KeyboardEvent } from 'react';
import { Pressable, View } from 'react-native';
import {
  aboutAuthor,
  aboutDescription,
  aboutLinks,
  aboutTitle,
  darkModeLabel,
} from '../shared/about.ts';
import { useNativeAction, NativeRequestError } from './native-api.ts';
import type { NativeDisplay } from './native-display.ts';
import { logbookIcon } from './logbook-icon.ts';
import {
  NativeAppearance,
  NativeButton,
  NativeProblem,
  NativeText,
  useColors,
  useDashboardLayout,
} from './native-ui.tsx';

export function NativeAbout({ version, display }: { version?: string; display: NativeDisplay }) {
  const [open, setOpen] = useState(false);
  const external = useNativeAction();
  const colors = useColors();
  const layout = useDashboardLayout();
  const divider = { borderTopWidth: 1, borderTopColor: colors.border };

  function openLink(href: string) {
    void external.run(async () => {
      try {
        await openExternalUrl(href);
      } catch {
        throw new NativeRequestError('open-failed', 'Couldn’t open the link. Try again.');
      }
    });
  }

  return (
    <>
      <NativeButton label={aboutTitle} icon="Info" iconOnly onPress={() => setOpen(true)} />
      {open && (
        <Modal
          title={aboutTitle}
          icon={<Icon icon={logbookIcon} size={26} />}
          open
          onOpenChange={setOpen}
        >
          <Modal.Content
            style={{ backgroundColor: colors.surface1 }}
            contentContainerStyle={{ padding: 16, gap: 0 }}
          >
            <NativeAppearance colors={colors} layout={layout}>
              <NativeText tone="foregroundMuted" style={{ maxWidth: 388, paddingBottom: 12 }}>
                {aboutDescription}
              </NativeText>
              {version && (
                <View
                  style={{
                    ...divider,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingVertical: 8,
                  }}
                >
                  <NativeText tone="foregroundMuted">App version</NativeText>
                  <NativeText style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>
                    {version}
                  </NativeText>
                </View>
              )}
              <View style={divider}>
                <DarkModeSwitch display={display} />
              </View>
              {aboutLinks.map(({ href, label }) => (
                <View key={href} style={divider}>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={label}
                    onPress={() => openLink(href)}
                    style={({ pressed }) => ({
                      minHeight: 44,
                      paddingVertical: 8,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      opacity: pressed ? 0.65 : 1,
                    })}
                  >
                    <NativeText tone="accent" style={{ flexShrink: 1 }}>
                      {label}
                    </NativeText>
                    <Icon name="ExternalLink" size={16} color={colors.accent} />
                  </Pressable>
                </View>
              ))}
              <View
                style={{
                  ...divider,
                  paddingTop: 8,
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <NativeText size={12} tone="foregroundMuted">
                  Made with ❤️ by
                </NativeText>
                <Pressable
                  accessibilityRole="link"
                  onPress={() => openLink(aboutAuthor.href)}
                  style={({ pressed }) => ({
                    minHeight: layout.compact ? 44 : 28,
                    justifyContent: 'center',
                    opacity: pressed ? 0.65 : 1,
                  })}
                >
                  <NativeText size={12} tone="accent">
                    {aboutAuthor.name}
                  </NativeText>
                </Pressable>
              </View>
              <NativeProblem message={external.problem} />
            </NativeAppearance>
          </Modal.Content>
        </Modal>
      )}
    </>
  );
}

function DarkModeSwitch({ display }: { display: NativeDisplay }) {
  const { dark } = display;
  const { web } = useDashboardLayout();
  const { palette } = useColors();
  const disabled = display.status !== 'ready' || display.saving;

  function toggle() {
    if (display.status === 'ready' && !display.saving) {
      void display.save({ darkMode: !dark }, display.revision);
    }
  }

  const keyboard = web
    ? {
        accessibilityDisabled: disabled,
        onKeyDown: (event: KeyboardEvent) => {
          if (event.key !== ' ') return;
          event.preventDefault();
          if (!event.repeat) toggle();
        },
      }
    : {};

  return (
    <>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={darkModeLabel}
        accessibilityState={{ checked: dark, disabled }}
        aria-checked={dark}
        onPress={toggle}
        {...keyboard}
        style={{
          minHeight: 44,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          opacity: disabled ? 0.65 : 1,
        }}
      >
        <NativeText>{darkModeLabel}</NativeText>
        <View
          aria-hidden
          style={{
            width: 36,
            height: 20,
            paddingHorizontal: 2,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: dark ? palette.action : palette['control-border'],
            backgroundColor: dark ? palette.action : palette['surface-sunken'],
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: dark ? 'flex-end' : 'flex-start',
          }}
        >
          <View
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: dark ? palette['on-action'] : palette['text-muted'],
            }}
          />
        </View>
      </Pressable>
      <NativeProblem
        message={display.saveError ? 'Couldn’t save dark mode. Try again.' : undefined}
      />
      {display.status === 'error' || display.status === 'invalid' || display.saveError ? (
        <NativeButton
          label={
            display.status === 'invalid'
              ? 'Reset appearance preference'
              : 'Reload appearance preference'
          }
          disabled={display.saving}
          onPress={() => void (display.status === 'invalid' ? display.reset() : display.reload())}
        />
      ) : null}
    </>
  );
}
