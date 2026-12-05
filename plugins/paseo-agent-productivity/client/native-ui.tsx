import type { PluginScreenProps } from '@getpaseo/plugin/client';
import { ExternalLink, Icon } from '@getpaseo/plugin/client/ui';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { lightPalette, type Palette } from '../shared/reporting-palette.ts';
import { dashboardDisplayFont, loadDashboardFont, syncFocusRing } from './web.ts';

type Colors = PluginScreenProps['theme']['colors'];
type DashboardColors = Colors & { palette: Palette };
type DashboardLayout = { width: number; compact: boolean; rail: boolean; web: boolean };
const Theme = createContext<DashboardColors | null>(null);
const Layout = createContext<DashboardLayout>({ width: 0, compact: false, rail: true, web: false });
export const useColors = () => useContext(Theme)!;
export const usePalette = () => useColors()?.palette ?? lightPalette;
export const useDashboardLayout = () => useContext(Layout);

export function NativeAppearance({
  colors,
  layout,
  children,
}: {
  colors: Colors & { palette?: Palette };
  layout: DashboardLayout;
  children: ReactNode;
}) {
  const palette = colors.palette ?? lightPalette;
  useEffect(() => {
    if (layout.web) syncFocusRing(palette.focus);
  }, [layout.web, palette.focus]);
  return (
    <Theme.Provider value={{ ...colors, palette }}>
      <Layout.Provider value={layout}>{children}</Layout.Provider>
    </Theme.Provider>
  );
}

export function NativePage({
  theme,
  palette = lightPalette,
  layout,
  children,
  navigation,
  scrollKey,
}: Pick<PluginScreenProps, 'theme' | 'layout'> & {
  palette?: Palette;
  children: ReactNode;
  navigation?: ReactNode;
  scrollKey?: string;
}) {
  const [width, setWidth] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const compact = width ? width < 720 : layout.compact;
  const rail = width ? width >= 1024 : !layout.compact;
  const web = layout.platform === 'web';
  useEffect(() => {
    if (web) loadDashboardFont();
  }, [web]);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [scrollKey]);
  const colors = {
    ...theme.colors,
    palette,
    surface0: palette.canvas,
    surface1: palette.surface,
    surface2: palette['surface-sunken'],
    foreground: palette.text,
    foregroundMuted: palette['text-muted'],
    accent: palette.action,
    accentForeground: palette['on-action'],
    border: palette.border,
    statusDanger: palette.danger,
    statusWarning: palette.warning,
    statusSuccess: palette.success,
  };
  return (
    <NativeAppearance colors={colors} layout={{ width, compact, rail, web }}>
      <View
        testID="agent-hq-app"
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={{
          flex: 1,
          flexDirection: navigation && rail ? 'row' : 'column',
          backgroundColor: colors.surface0,
        }}
      >
        {!compact && navigation}
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: compact ? 16 : 24,
            paddingTop: navigation || compact ? undefined : 32,
            alignItems: 'center',
          }}
          style={{ flex: 1, minWidth: 0 }}
        >
          <View style={{ width: '100%', maxWidth: navigation ? 1440 : 712, gap: 16 }}>
            {children}
          </View>
        </ScrollView>
        {compact && navigation}
      </View>
    </NativeAppearance>
  );
}

export function NativeText({
  children,
  tone = 'foreground',
  size = 14,
  heading = false,
  announce = false,
  selectable = false,
  style,
}: {
  children: ReactNode;
  tone?: keyof Colors;
  size?: number;
  heading?: boolean;
  announce?: boolean;
  selectable?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const colors = useColors();
  const { web } = useDashboardLayout();
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      accessibilityLiveRegion={announce ? 'polite' : undefined}
      selectable={selectable}
      style={[
        {
          color: colors[tone],
          fontSize: size,
          lineHeight: size + (size <= 13 ? 4 : 6),
          fontWeight: heading ? (size < 20 ? '600' : '700') : '400',
          fontFamily: web && heading && size >= 16 ? dashboardDisplayFont : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export const cardShadow = {
  shadowColor: lightPalette.text,
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.07,
  shadowRadius: 6,
  elevation: 1,
} as const;

export function NativeProjectCredit() {
  const palette = usePalette();
  const { compact } = useDashboardLayout();
  return (
    <View
      style={{
        marginTop: 16,
        borderTopWidth: 1,
        borderColor: palette.border,
        paddingTop: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
      }}
    >
      <NativeText size={12} tone="foregroundMuted">
        Made with ❤️ by
      </NativeText>
      <ExternalLink href="https://github.com/kelvicthrust/agent-productivity-hq">
        <View style={{ minHeight: compact ? 44 : 28, justifyContent: 'center' }}>
          <NativeText size={12} style={{ textDecorationLine: 'underline' }}>
            kelvicthrust
          </NativeText>
        </View>
      </ExternalLink>
    </View>
  );
}

export function NativeCard({
  title,
  children,
  headingAccessory,
  style,
}: {
  title?: string;
  children: ReactNode;
  headingAccessory?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        {
          ...cardShadow,
          backgroundColor: colors.surface1,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 14,
          padding: 16,
          gap: 10,
        },
        style,
      ]}
    >
      {(title || headingAccessory) && (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          {title && (
            <NativeText heading size={16}>
              {title}
            </NativeText>
          )}
          {headingAccessory}
        </View>
      )}
      {children}
    </View>
  );
}

export function NativeRow({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 6 }}>
      {children}
    </View>
  );
}

export function NativeActions({ children, trailing }: { children: ReactNode; trailing?: boolean }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        justifyContent: trailing ? 'flex-end' : 'flex-start',
      }}
    >
      {children}
    </View>
  );
}

export function NativeButton({
  ref,
  label,
  accessibilityLabel,
  onPress,
  disabled,
  expanded,
  primary,
  selected,
  tabIndex,
  variant = 'outline',
  selectionRole = 'checkbox',
  icon,
  iconOnly,
  style,
}: {
  ref?: Ref<View>;
  label: string;
  accessibilityLabel?: string;
  onPress(): void;
  disabled?: boolean;
  expanded?: boolean;
  primary?: boolean;
  selected?: boolean;
  tabIndex?: 0 | -1 | undefined;
  variant?: 'outline' | 'ghost' | 'pill';
  selectionRole?: 'checkbox' | 'radio';
  icon?: string;
  iconOnly?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const palette = colors.palette;
  const { compact, web } = useDashboardLayout();
  const actionColor = primary
    ? colors.accentForeground
    : selected
      ? colors.accent
      : colors.foreground;
  // Paseo's web host handles Enter on pressables, but only native button elements get Space.
  const webKeys =
    web && selected !== undefined
      ? {
          onKeyDown: (event: KeyboardEvent) => {
            if (event.key !== ' ' || disabled) return;
            event.preventDefault();
            if (!event.repeat) onPress();
          },
        }
      : {};
  return (
    <Pressable
      ref={ref}
      accessibilityRole={selected === undefined ? 'button' : selectionRole}
      accessibilityLabel={accessibilityLabel ?? (iconOnly ? label : undefined)}
      accessibilityState={{
        checked: selected,
        disabled: Boolean(disabled),
        expanded,
      }}
      aria-checked={selected}
      aria-expanded={expanded}
      tabIndex={tabIndex}
      {...webKeys}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          paddingHorizontal: iconOnly ? 0 : 12,
          paddingVertical: compact ? 6 : 3,
          minHeight: compact ? 44 : 30,
          minWidth: iconOnly ? 44 : undefined,
          maxWidth: '100%',
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          borderRadius: variant === 'pill' ? 999 : 8,
          borderWidth: 1,
          borderColor:
            primary || selected
              ? colors.accent
              : variant === 'outline'
                ? palette['border-strong']
                : 'transparent',
          backgroundColor: primary
            ? colors.accent
            : selected
              ? palette['selection-surface']
              : variant === 'outline'
                ? colors.surface1
                : 'transparent',
          opacity: disabled ? 0.55 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={14} color={actionColor} />}
      {!iconOnly && (
        <Text
          style={{
            color: actionColor,
            fontSize: 14,
            fontWeight: primary || selected ? '600' : '500',
            flexShrink: 1,
          }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function NativeInput(props: TextInputProps & { ref?: Ref<TextInput> }) {
  const colors = useColors();
  return (
    <TextInput
      autoCapitalize="none"
      autoCorrect={false}
      placeholderTextColor={colors.foregroundMuted}
      style={{
        backgroundColor: colors.surface0,
        color: colors.foreground,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: 8,
        minHeight: 44,
        paddingHorizontal: 12,
        fontSize: 16,
      }}
      {...props}
    />
  );
}

export function NativeProblem({ message }: { message?: string }) {
  return message ? (
    <NativeText announce tone="statusDanger">
      {message}
    </NativeText>
  ) : null;
}
