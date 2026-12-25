import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { addDays, addMonths, be, MON_FULL, parse, thDate, today, WD, ymd } from '@/lib/thai';
import { Btn, C, Row, Sheet, T, s } from './ui';

/** ตัวเลือกวันที่ภาษาไทย ปี พ.ศ. */
export function ThaiDatePicker({ value, onChange, label }: { value: string; onChange: (d: string) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(value.slice(0, 7) + '-01');
  const first = parse(view);
  const y = first.getFullYear(), m = first.getMonth();
  const dim = new Date(y, m + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: dim }, (_, i) => ymd(new Date(y, m, i + 1)))];
  const t = today();
  const pick = (d: string) => { onChange(d); setOpen(false); };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={label ?? 'เลือกวันที่'} style={[s.input, { justifyContent: 'center' }]}
        onPress={() => { setView(value.slice(0, 7) + '-01'); setOpen(true); }}>
        <T>{thDate(value)}</T>
      </Pressable>
      <Sheet visible={open} title={label ?? 'เลือกวันที่'} onClose={() => setOpen(false)}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <Btn small title="‹" onPress={() => setView(addMonths(view, -1))} />
          <T b size={17}>{MON_FULL[m]} {be(y)}</T>
          <Btn small title="›" onPress={() => setView(addMonths(view, 1))} />
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {WD.map(w => <View key={w} style={{ width: '14.28%', alignItems: 'center', paddingVertical: 4 }}><T mut>{w}</T></View>)}
          {cells.map((d, i) => (
            <View key={d ?? 'e' + i} style={{ width: '14.28%', padding: 2 }}>
              {d && (
                <Pressable onPress={() => pick(d)} accessibilityLabel={thDate(d)}
                  style={{ minHeight: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: d === value ? C.grn : C.card, borderWidth: 1, borderColor: d === t ? C.grn : 'transparent' }}>
                  <T color={d === value ? C.onGrn : C.ink} b={d === value}>{parse(d).getDate()}</T>
                </Pressable>
              )}
            </View>
          ))}
        </View>
        <Row style={{ marginTop: 10 }}>
          <Btn small title="วันนี้" onPress={() => pick(t)} />
          <Btn small title="พรุ่งนี้" onPress={() => pick(addDays(t, 1))} />
        </Row>
      </Sheet>
    </>
  );
}
