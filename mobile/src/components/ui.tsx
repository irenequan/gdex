import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useState, type ReactNode } from 'react'
import {
  ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native'
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { initials, STATUS, type Status } from '@/lib/api'
import { useSession } from '@/lib/session'
import { C, F, R } from '@/lib/theme'

/** Space reserved at the bottom of every screen for the floating tab bar. */
export const TAB_BAR_SPACE = 120

/** Top padding for a screen under the transparent stack header: iOS insets it automatically, Android and web don't. */
export function useHeaderSpace(base = 16) {
  const insets = useSafeAreaInsets()
  return Platform.OS === 'ios' ? base : insets.top + 56 + base
}

export function Backdrop() {
  return (
    <LinearGradient colors={[C.bgTop, C.bgMid, C.bgBottom]} locations={[0, 0.45, 1]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }}
      style={StyleSheet.absoluteFill} pointerEvents="none" />
  )
}

/** GDEx "reversed microscope G": the microscope's arm forms the G, with a globe at its center (43 × 76 grid). */
export function Mark({ height = 40, tone = 'light' }: { height?: number; tone?: 'dark' | 'light' }) {
  const ink = tone === 'dark' ? C.white : C.night
  const hole = tone === 'dark' ? C.night : C.white
  const w = (height * 43) / 76
  return (
    <View aria-hidden style={{ width: w, height }}>
      <Svg width={w} height={height} viewBox="0 0 43 76">
        <G fill="none" stroke={ink}>
          <Path d="M26.34 39.08 A13.5 13.5 0 1 0 33.47 50.06" strokeWidth={6.5} />
          <Line x1={25} y1={49.9} x2={36.6} y2={49.9} strokeWidth={5.5} />
          <Line x1={5} y1={4} x2={8.6} y2={9.2} strokeWidth={4.5} />
          <Line x1={10.3} y1={11.6} x2={24.4} y2={32} strokeWidth={6} />
        </G>
        <Circle cx={26.6} cy={35.8} r={2.8} fill={ink} />
        <Circle cx={26.6} cy={35.8} r={1.1} fill={hole} />
        <Rect x={18} y={62} width={4} height={9} fill={ink} />
        <Rect x={3} y={70} width={37} height={3.6} rx={1.8} fill={ink} />
        <Circle cx={17.5} cy={50.6} r={6.2} fill={C.pink} />
        <G fill="none" stroke="#fff" strokeWidth={1.1}>
          <Ellipse cx={17.5} cy={50.6} rx={2.5} ry={6.2} />
          <Line x1={11.3} y1={50.6} x2={23.7} y2={50.6} />
          <Line x1={17.5} y1={44.4} x2={17.5} y2={56.8} />
        </G>
      </Svg>
    </View>
  )
}

/** App-icon tile: the mark in white on night purple. */
export function Logo({ size = 44 }: { size?: number }) {
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size * 0.23, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center' }}>
      <Mark height={size * 0.72} tone="dark" />
    </View>
  )
}

/** Wordmark: the microscope stands in for the G, then "DE" and a lilac "x". */
export function Wordmark({ size = 22, tone = 'light', tagline = false }: { size?: number; tone?: 'dark' | 'light'; tagline?: boolean }) {
  const dark = tone === 'dark'
  return (
    <View accessible accessibilityLabel="GDEx, Global Dermatology Exchange" style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: size * 0.1 }}>
        <Mark height={size * 1.75} tone={tone} />
        <Text style={{ fontFamily: F.brand, fontSize: size, lineHeight: size * 1.05, marginBottom: size * 0.02, color: dark ? C.white : C.night, includeFontPadding: false }}>
          DE<Text style={{ color: dark ? C.lilac : C.lilacDeep }}>x</Text>
        </Text>
      </View>
      {tagline && <T weight="medium" style={{ fontSize: Math.max(9, size * 0.27), letterSpacing: 1.1, color: dark ? 'rgba(255,255,255,0.7)' : C.ink2 }}>GLOBAL DERMATOLOGY EXCHANGE</T>}
    </View>
  )
}

export function T({ style, weight, ...p }: TextProps & { weight?: 'light' | 'regular' | 'medium' | 'semi' }) {
  const fontFamily = weight === 'semi' ? F.semi : weight === 'medium' ? F.medium : weight === 'light' ? F.light : F.regular
  return <Text {...p} style={[{ fontFamily, color: C.ink, fontSize: 15 }, style]} />
}

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text accessibilityRole="header" style={[s.h1, style]}>{children}</Text>
}

export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <T accessibilityRole="header" weight="medium" style={[{ fontSize: 19 }, style]}>{children}</T>
}

export function Eyebrow({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <T weight="medium" style={[s.eyebrow, style]}>{children}</T>
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>
}

export function Glass({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.glass, style]}>{children}</View>
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <LinearGradient colors={[C.mauve, C.periwinkle]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <T weight="semi" style={{ color: '#fff', fontSize: size * 0.38 }}>{initials(name)}</T>
    </LinearGradient>
  )
}

export function Field({ label, multiline, style, ...p }: TextInputProps & { label: string }) {
  const [focus, setFocus] = useState(false)
  return (
    <View style={{ gap: 7 }}>
      <T weight="medium" style={{ fontSize: 14, color: C.ink2 }}>{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8a8496"
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[s.input, multiline && { minHeight: 104 }, focus && s.inputFocus, style]}
        {...p}
      />
    </View>
  )
}

/** A select: tap to open a sheet of options. */
export function PickerField({ label, value, options, onChange, compact, onGlass, inRow }: {
  label: string
  value: string
  options: { value: string; label: string }[] | string[]
  onChange: (v: string) => void
  compact?: boolean
  onGlass?: boolean
  /** share a horizontal row equally with siblings */
  inRow?: boolean
}) {
  const [open, setOpen] = useState(false)
  const insets = useSafeAreaInsets()
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  const current = opts.find((o) => o.value === value)?.label ?? value
  return (
    <View style={[{ gap: 7 }, inRow && { flexGrow: 1, flexBasis: 0 }]}>
      <T weight="medium" style={{ fontSize: compact ? 13 : 14, color: C.ink2 }}>{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${current}`} onPress={() => setOpen(true)}
        style={({ pressed }) => [s.input, s.select, onGlass && { backgroundColor: C.glassStrong }, pressed && { backgroundColor: C.accentSoft }]}>
        <T numberOfLines={1} style={{ flexShrink: 1 }}>{current}</T>
        <T style={{ color: C.muted }}>▾</T>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close" />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={s.grabber} />
          <T weight="medium" style={{ fontSize: 18, paddingHorizontal: 24, paddingBottom: 8 }}>{label}</T>
          <ScrollView style={{ maxHeight: 440 }}>
            {opts.map((o) => {
              const sel = o.value === value
              return (
                <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: sel }}
                  onPress={() => { onChange(o.value); setOpen(false) }}
                  style={({ pressed }) => [s.option, sel && { backgroundColor: C.accentSoft }, pressed && { backgroundColor: C.field }]}>
                  <T weight={sel ? 'medium' : 'regular'} style={{ color: sel ? C.accent : C.ink, fontSize: 16 }}>{o.label}</T>
                  {sel && <T style={{ color: C.accent }}>✓</T>}
                </Pressable>
              )
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  )
}

export function Chip({ label, on, onPress, count, onGlass, radio }: {
  label: string; on: boolean; onPress: () => void; count?: number; onGlass?: boolean; radio?: boolean
}) {
  return (
    <Pressable accessibilityRole={radio ? 'radio' : 'checkbox'} accessibilityState={radio ? { selected: on } : { checked: on }} onPress={onPress}
      style={({ pressed }) => [s.chip, onGlass && { backgroundColor: C.glassStrong }, on && { backgroundColor: C.accent }, pressed && !on && { backgroundColor: C.accentSoft }]}>
      <T style={{ fontSize: 14, color: on ? '#fff' : C.ink }}>{label}</T>
      {count !== undefined && <T style={{ fontSize: 12, color: on ? 'rgba(255,255,255,0.8)' : C.muted }}>{count}</T>}
    </Pressable>
  )
}

export function Check({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={s.check}>
      <View style={[s.box, on && { backgroundColor: C.accent, borderColor: C.accent }]}>
        {on && <Text style={{ color: '#fff', fontSize: 13, lineHeight: 16 }}>✓</Text>}
      </View>
      <T style={{ flex: 1, lineHeight: 21 }}>{label}</T>
    </Pressable>
  )
}

export function Button({ title, onPress, variant = 'primary', disabled, busy, style }: {
  title: string
  onPress: () => void
  variant?: 'primary' | 'secondary' | 'white'
  disabled?: boolean
  busy?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const primary = variant === 'primary'
  const bg = primary ? C.ink : variant === 'white' ? C.white : C.field
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled || !!busy }} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: pressed ? (primary ? '#3a3540' : C.accentSoft) : bg }, (disabled || busy) && { opacity: 0.5 }, style]}>
      {busy ? <ActivityIndicator color={primary ? '#fff' : C.accent} /> : (
        <T weight="medium" style={{ color: primary ? '#fff' : C.ink, fontSize: 16 }}>{title}</T>
      )}
    </Pressable>
  )
}

export function Badge({ status }: { status: Status }) {
  const st = STATUS[status]
  return <T weight="medium" style={[s.badge, { backgroundColor: st.bg, color: st.fg }]}>{st.label}</T>
}

export function Tag({ label, dark }: { label: string; dark?: boolean }) {
  return <T style={[s.badge, dark ? { backgroundColor: C.ink, color: '#fff' } : { backgroundColor: C.field, color: C.ink2 }]}>{label}</T>
}

export function Alert({ kind, children }: { kind: 'error' | 'ok' | 'info'; children: ReactNode }) {
  const st = kind === 'error' ? { bg: C.errBg, fg: C.err } : kind === 'ok' ? { bg: C.okBg, fg: C.ok } : { bg: C.glassStrong, fg: C.ink2 }
  return (
    <View accessibilityRole={kind === 'error' ? 'alert' : 'summary'} style={{ backgroundColor: st.bg, padding: 14, borderRadius: 16 }}>
      <T style={{ color: st.fg, fontSize: 14, lineHeight: 20 }}>{children}</T>
    </View>
  )
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = Math.min(100, (value / max) * 100)
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max, now: Math.min(value, max) }}
      style={{ height: 8, borderRadius: 8, backgroundColor: C.field, overflow: 'hidden' }}>
      <LinearGradient colors={[C.mauve, C.periwinkle]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${pct}%`, height: '100%', borderRadius: 8 }} />
    </View>
  )
}

/** Top bar in the Luma style: logo tile, greeting, and your profile on the right. */
export function AppBar() {
  const { me } = useSession()
  const insets = useSafeAreaInsets()
  return (
    <View style={[s.bar, { paddingTop: insets.top + 8 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, flexShrink: 1 }}>
        <Wordmark size={24} />
        <T style={{ fontSize: 13, color: C.ink2, flexShrink: 1, marginBottom: 2 }} numberOfLines={1}>Welcome{me ? `, ${me.name.split(' ')[0]}` : ''}</T>
      </View>
      {me && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Your profile, ${me.tokens} tokens`} onPress={() => router.navigate('/profile')}
          style={({ pressed }) => [s.meChip, pressed && { backgroundColor: C.white }]}>
          <Avatar name={me.name} size={32} />
          <T weight="medium" style={{ fontSize: 14 }}>{me.tokens}</T>
        </Pressable>
      )}
    </View>
  )
}

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: 'transparent' }} contentContainerStyle={{ padding: 16, paddingBottom: TAB_BAR_SPACE, gap: 16 }}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {children}
    </ScrollView>
  )
}

export const s = StyleSheet.create({
  h1: { fontFamily: F.regular, fontSize: 34, color: C.ink, lineHeight: 40, letterSpacing: -0.6 },
  eyebrow: { fontSize: 12, letterSpacing: 1.6, textTransform: 'uppercase', color: C.muted },
  card: { backgroundColor: C.white, borderRadius: R.card, padding: 20, gap: 14, shadowColor: '#363060', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  glass: { backgroundColor: C.glass, borderRadius: R.card, padding: 18, gap: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  input: { borderWidth: 1.5, borderColor: 'transparent', borderRadius: R.field, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: C.field, fontFamily: F.regular, fontSize: 16, color: C.ink, minHeight: 48 },
  inputFocus: { borderColor: C.periwinkle, backgroundColor: C.white },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(30,27,32,0.4)' },
  sheet: { backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 12 },
  option: { paddingHorizontal: 24, minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, minHeight: 44, borderRadius: R.pill, backgroundColor: C.field },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: '#8d84a6', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44, paddingVertical: 6 },
  btn: { minHeight: 52, borderRadius: R.pill, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  badge: { fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10, gap: 12 },
  meChip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4, paddingRight: 12, paddingVertical: 4, borderRadius: R.pill, backgroundColor: C.glassStrong, minHeight: 44 },
})
