import type { ReactNode } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const C = {
  bg: '#0c1a17', card: '#13261f', card2: '#183129', line: '#244038',
  ink: '#eaf3ee', mut: '#94ab9f', grn: '#34d27a', org: '#ff9a3c', red: '#ff5a5a', yel: '#f5c83b', pur: '#b48cff',
  onGrn: '#062014',
};

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return scroll
    ? <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    : <View style={{ flex: 1, backgroundColor: C.bg }}>{children}</View>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function T({ children, style, mut, b, size, color, numberOfLines }:
  { children: ReactNode; style?: StyleProp<TextStyle>; mut?: boolean; b?: boolean; size?: number; color?: string; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[{ color: color ?? (mut ? C.mut : C.ink), fontSize: size ?? (mut ? 13 : 15) }, b && { fontWeight: '700' }, style]}>{children}</Text>;
}

export function Btn({ title, onPress, kind = 'default', small, disabled, busy, style }:
  { title: string; onPress?: () => void; kind?: 'default' | 'primary' | 'danger'; small?: boolean; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle> }) {
  const primary = kind === 'primary';
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || busy}
      style={({ pressed }) => [s.btn, small && s.btnSm, primary && { backgroundColor: C.grn, borderColor: C.grn },
        (pressed || disabled) && { opacity: 0.6 }, style]}>
      {busy ? <ActivityIndicator color={primary ? C.onGrn : C.ink} /> :
        <Text style={{ color: primary ? C.onGrn : kind === 'danger' ? C.red : C.ink, fontWeight: '600', fontSize: small ? 14 : 16 }}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return <View style={{ marginBottom: 12 }}><T mut style={{ marginBottom: 4 }}>{label}</T>{children}{hint}</View>;
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor="#5f776c" {...props} style={[s.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, props.style]} />;
}

export function Seg<K extends string>({ value, options, onChange }:
  { value: K; options: { key: K; label: string; color?: string }[]; onChange: (k: K) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
      {options.map(o => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} accessibilityState={{ selected: on }}
            style={[s.seg, on && { borderColor: o.color ?? C.grn, backgroundColor: (o.color ?? C.grn) + '33' }]}>
            <Text style={{ color: C.ink, fontWeight: on ? '700' : '400', fontSize: 14, textAlign: 'center' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, color }: { label: string; color?: string }) {
  return <View style={[s.chip, color ? { borderColor: color } : null]}><Text style={{ color: C.ink, fontSize: 12 }}>{label}</Text></View>;
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

/** แผ่นล่าง (bottom sheet) ใช้กับฟอร์มรับเงิน ผลการฉีด ใบเสร็จ */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: 16 + insets.bottom }]}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <T b size={20}>{title}</T>
          <Btn small title="ปิด" onPress={onClose} />
        </Row>
        <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </View>
    </Modal>
  );
}

export function ErrorBox({ text }: { text: string | null }) {
  return text ? <View style={s.warn}><T color="#ffd58a" size={14}>{text}</T></View> : null;
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 14 },
  btn: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  btnSm: { minHeight: 38, borderRadius: 12, paddingHorizontal: 12 },
  input: { backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 12, minHeight: 46, paddingHorizontal: 12, color: C.ink, fontSize: 16 },
  seg: { flexGrow: 1, flexBasis: 90, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, borderWidth: 1, borderColor: C.line, backgroundColor: C.card2 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.6)' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, maxHeight: '92%', borderTopWidth: 1, borderColor: C.line },
  warn: { padding: 10, borderRadius: 12, backgroundColor: '#3a2a10', marginBottom: 10 },
});
