import type { ComponentRef, ReactNode, Ref } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { CRESTS } from './crests';
import { useKeyboardSpace } from './keyboard';
import { color, font, space, TOUCH } from './theme';

type Tone = 'plain' | 'gold' | 'ok' | 'warn' | 'danger';
const TONE: Readonly<Record<Tone, string>> = {
  plain: color.secondary,
  gold: color.gold,
  ok: color.ok,
  warn: color.warn,
  danger: color.danger,
};

export function Heading({ style, ...rest }: TextProps) {
  return <Text accessibilityRole="header" {...rest} style={[styles.heading, style]} />;
}

export function Body({
  tone = 'plain',
  bold = false,
  small = false,
  style,
  ...rest
}: TextProps & { tone?: Tone | 'muted' | 'text'; bold?: boolean; small?: boolean }) {
  const tint = tone === 'muted' ? color.muted : tone === 'text' ? color.text : TONE[tone];
  return (
    <Text
      {...rest}
      style={[styles.body, small && styles.small, bold && styles.bold, { color: tint }, style]}
    />
  );
}

/**
 * One scrolling page. Screens under the native title bar leave the top edge to it, and tabs leave
 * the bottom edge to the tab bar. A footer takes the bottom edge, so its colour reaches the end.
 */
export function Page({
  children,
  edges = ['left', 'right', 'bottom'],
  onRefresh,
  refreshing = false,
  footer,
}: {
  children: ReactNode;
  edges?: readonly Edge[];
  onRefresh?: () => void;
  refreshing?: boolean;
  footer?: ReactNode;
}) {
  const { page, space: keyboard, column } = useKeyboardSpace();
  const beside = column ? ({ width: column, alignSelf: 'flex-start' } as const) : null;
  // The keyboard already covers the system bar at the bottom: no second space for it.
  const system = keyboard === 0 && edges.includes('bottom');
  const safe = system && !footer ? edges : edges.filter((edge) => edge !== 'bottom');
  return (
    <View ref={page} collapsable={false} style={[styles.page, { paddingBottom: keyboard }]}>
      <SafeAreaView style={styles.page} edges={safe}>
        <ScrollView
          contentContainerStyle={[styles.content, beside]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={color.gold}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
        {footer ? (
          <SafeAreaView edges={system ? ['bottom'] : []} style={[styles.footer, beside]}>
            {footer}
          </SafeAreaView>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

export function Card({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <View style={styles.card}>
      {title ? <Heading style={styles.cardTitle}>{title}</Heading> : null}
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled = false,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  busy?: boolean;
}) {
  const off = disabled || busy;
  const tint = kind === 'primary' ? color.onGold : kind === 'danger' ? color.danger : color.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' ? styles.primary : styles.outlined,
        kind === 'danger' && { borderColor: color.danger },
        (pressed || off) && styles.dim,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={tint} />
      ) : (
        <Text style={[styles.buttonText, { color: tint }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  ref,
  style,
  ...input
}: Omit<TextInputProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  label: string;
  hint?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  return (
    <View style={[styles.field, style]}>
      <Body bold small>
        {label}
      </Body>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={color.muted}
        {...input}
        style={styles.input}
      />
      {hint ? (
        <Body small tone="muted">
          {hint}
        </Body>
      ) : null}
    </View>
  );
}

/** A message that appears after an action. Screen readers read it at once. */
export function Notice({ text, tone = 'danger' }: { text: string | null; tone?: Tone }) {
  if (!text) return null;
  return (
    <View accessibilityLiveRegion="polite" style={[styles.notice, { borderColor: TONE[tone] }]}>
      <Body tone="text">{text}</Body>
    </View>
  );
}

/** One choice of a group: whole card is the touch target, the chosen one has a gold frame. */
export function Option({
  label,
  description,
  selected,
  onPress,
  children,
}: {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={description ? `${label}. ${description}` : label}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={[styles.option, selected && styles.optionOn]}
    >
      {children}
      <View style={children ? undefined : styles.fill}>
        <Body bold tone={selected ? 'gold' : 'text'}>
          {label}
        </Body>
        {description ? (
          <Body small tone="muted">
            {description}
          </Body>
        ) : null}
      </View>
    </Pressable>
  );
}

export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Body tone="muted">{label}</Body>
      <Body bold tone="text" style={styles.factValue}>
        {value}
      </Body>
    </View>
  );
}

/** `drawn`: a crest of the pack, drawn by the server in the colours of the club. */
export function Crest({
  id,
  drawn = null,
  size = 48,
}: {
  id: string;
  drawn?: string | null;
  size?: number;
}) {
  return <SvgXml xml={drawn ?? CRESTS[id] ?? CRESTS.DEFAULT ?? null} width={size} height={size} />;
}

/** A short choice next to others. */
export function Chip({
  label,
  selected = false,
  disabled = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.optionOn,
        (pressed || disabled) && styles.dim,
      ]}
    >
      <Body bold small tone={selected ? 'gold' : 'text'}>
        {label}
      </Body>
    </Pressable>
  );
}

export function Chips({ children }: { children: ReactNode }) {
  return <View style={styles.chips}>{children}</View>;
}

/** A value from 0 to 100. */
export function Bar({ label, value }: { label: string; value: number }) {
  const width = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <View accessible accessibilityLabel={`${label}: ${width}`} style={{ gap: space.xs }}>
      <View style={styles.fact}>
        <Body small tone="muted">
          {label}
        </Body>
        <Body small bold tone="text">
          {width}
        </Body>
      </View>
      <View style={styles.track}>
        <View style={[styles.bar, { width: `${width}%` }]} />
      </View>
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center} accessibilityLabel="Wczytywanie" accessible>
      <ActivityIndicator color={color.gold} size="large" />
    </View>
  );
}

export function Failure({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <View style={styles.center}>
      <Body style={styles.centerText}>{text}</Body>
      <Button label="Spróbuj ponownie" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  content: {
    padding: space.lg,
    gap: space.lg,
    paddingBottom: space.xl,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  footer: {
    padding: space.lg,
    gap: space.sm,
    borderTopWidth: 1,
    borderColor: color.border,
    backgroundColor: color.raised,
  },
  heading: { color: color.text, fontFamily: font.heading, fontSize: 24, lineHeight: 30 },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  bold: { fontFamily: font.bold },
  card: {
    backgroundColor: color.panel,
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: space.lg,
    gap: space.md,
  },
  cardTitle: { fontSize: 18, lineHeight: 24 },
  button: {
    minHeight: TOUCH,
    borderRadius: 10,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: color.gold },
  outlined: { borderWidth: 1, borderColor: color.border, backgroundColor: color.raised },
  dim: { opacity: 0.55 },
  buttonText: { fontFamily: font.bold, fontSize: 16, textAlign: 'center' },
  field: { gap: space.xs },
  input: {
    minHeight: TOUCH,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 10,
    backgroundColor: color.inset,
    color: color.text,
    fontFamily: font.body,
    fontSize: 16,
    paddingHorizontal: space.md,
  },
  notice: {
    borderWidth: 1,
    borderRadius: 10,
    padding: space.md,
    backgroundColor: color.inset,
  },
  option: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 10,
    padding: space.md,
    backgroundColor: color.inset,
  },
  optionOn: { borderColor: color.gold },
  fill: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: TOUCH,
    minWidth: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 10,
    paddingHorizontal: space.md,
    backgroundColor: color.inset,
  },
  track: { height: 6, borderRadius: 3, backgroundColor: color.border, overflow: 'hidden' },
  bar: { height: 6, backgroundColor: color.gold },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  factValue: { flexShrink: 1, textAlign: 'right' },
  center: {
    flex: 1,
    justifyContent: 'center',
    gap: space.lg,
    padding: space.xl,
    backgroundColor: color.bg,
  },
  centerText: { textAlign: 'center' },
});
