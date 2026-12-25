import { signOut } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Btn, C, Card, Dot, ErrorBox, Field, Input, Row, Screen, T } from '@/components/ui';
import { api } from '@/lib/api';
import { SERVICES } from '@/lib/catalog';
import { auth } from '@/lib/firebase';
import type { ServiceKey, Settings } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

export default function SettingsScreen() {
  const { data, error } = useLoad(() => api.settings.get(), []);
  const [s, setS] = useState<Settings | null>(null);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setS(data); }, [data]);
  if (!s) return <Screen><ErrorBox text={error} /></Screen>;

  const up = (p: Partial<Settings>) => setS({ ...s, ...p });
  const num = (v: string) => Number(v.replace(/[^\d.]/g, '')) || 0;
  const save = async () => {
    setBusy(true);
    try {
      const { closedDays, receiptSeq, ...rest } = s; // eslint-disable-line @typescript-eslint/no-unused-vars
      setS(await api.settings.put(rest));
      Alert.alert('บันทึกแล้ว');
    } catch (e) { Alert.alert('บันทึกไม่สำเร็จ', e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  const addAssistant = () => {
    const n = newName.trim();
    if (n && !s.assistants.includes(n)) up({ assistants: [...s.assistants, n] });
    setNewName('');
  };

  return (
    <Screen>
      <View style={{ padding: 12, gap: 12 }}>
        <Card>
          <T b style={{ marginBottom: 8 }}>ข้อมูลร้าน (แสดงบนใบเสร็จและรายงาน)</T>
          <Field label="ชื่อร้าน/ผู้ให้บริการ"><Input value={s.bizName} onChangeText={v => up({ bizName: v })} /></Field>
          <Field label="เบอร์โทร"><Input value={s.bizPhone} onChangeText={v => up({ bizPhone: v })} keyboardType="phone-pad" /></Field>
          <Field label="ที่อยู่"><Input value={s.bizAddr} onChangeText={v => up({ bizAddr: v })} multiline /></Field>
          <Field label="เลขประจำตัวผู้เสียภาษี (ถ้ามี)"><Input value={s.taxId} onChangeText={v => up({ taxId: v })} keyboardType="number-pad" /></Field>
          <Field label="พร้อมเพย์สำหรับรับโอน (ถ้ามี)"><Input value={s.promptPay} onChangeText={v => up({ promptPay: v })} keyboardType="number-pad" /></Field>
          <T mut>ออกใบเสร็จไปแล้ว {s.receiptSeq} ใบ</T>
        </Card>

        <Card>
          <T b style={{ marginBottom: 8 }}>ราคาและกำลังบิน</T>
          {(Object.keys(SERVICES) as ServiceKey[]).map(k => (
            <Field key={k} label={`ราคา${SERVICES[k].name} (บาท/ไร่)`}>
              <Input keyboardType="decimal-pad" value={String(s.rates[k] ?? 0)} onChangeText={v => up({ rates: { ...s.rates, [k]: num(v) } })} />
            </Field>
          ))}
          <Field label="รับงานได้สูงสุด (ไร่/วัน)"><Input keyboardType="number-pad" value={String(s.maxRai)} onChangeText={v => up({ maxRai: num(v) })} /></Field>
          <T mut>ราคาใหม่ใช้กับคิวที่จดหลังจากนี้ คิวเดิมคงราคาเดิม</T>
        </Card>

        <Card>
          <T b style={{ marginBottom: 8 }}>ผู้ช่วยนักบิน</T>
          <Field label="ค่าจ้างผู้ช่วยตั้งต้น (บาท/ไร่)"><Input keyboardType="decimal-pad" value={String(s.assistRate)} onChangeText={v => up({ assistRate: num(v) })} /></Field>
          {s.assistants.map(a => (
            <Row key={a} style={{ paddingVertical: 6 }}>
              <Dot color={C.pur} /><T style={{ flex: 1 }}>{a}</T>
              <Btn small kind="danger" title="ลบ" onPress={() => up({ assistants: s.assistants.filter(x => x !== a) })} />
            </Row>
          ))}
          <Row style={{ marginTop: 6 }}>
            <Input style={{ flex: 1 }} value={newName} onChangeText={setNewName} placeholder="ชื่อผู้ช่วยคนใหม่" onSubmitEditing={addAssistant} />
            <Btn title="เพิ่ม" onPress={addAssistant} />
          </Row>
        </Card>

        <Btn kind="primary" busy={busy} title="บันทึกการตั้งค่า" onPress={save} />
        <Btn kind="danger" title={`ออกจากระบบ (${auth.currentUser?.email ?? ''})`} onPress={() => signOut(auth)} />
      </View>
    </Screen>
  );
}
