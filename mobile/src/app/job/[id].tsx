import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { FarmerHistory } from '@/components/FarmerHistory';
import { LocationPicker } from '@/components/LocationPicker';
import { PhotoPicker } from '@/components/PhotoPicker';
import { ThaiDatePicker } from '@/components/ThaiDatePicker';
import { Btn, C, Card, ErrorBox, Field, Input, Row, Screen, Seg, T } from '@/components/ui';
import { api } from '@/lib/api';
import { CHEM_TYPES, SERVICES } from '@/lib/catalog';
import { baht, today } from '@/lib/thai';
import type { Chem, ChemType, JobInput, ServiceKey, Settings } from '@/lib/types';

const blank = (date: string): JobInput => ({
  date, time: '07:00', farmer: '', phone: '', loc: '', lat: null, lng: null, service: 'spray',
  rai: 0, rate: null, assistant: '', assistPay: null, note: '', chems: [{ type: 'insect', name: '', dose: '' }], photos: [],
});

export default function JobForm() {
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const isNew = id === 'new';
  const [f, setF] = useState<JobInput>(blank(date ?? today()));
  const [raiText, setRaiText] = useState('');
  const [rateText, setRateText] = useState('');
  const [payText, setPayText] = useState('');
  const [settings, setSettings] = useState<Settings | null>(null);
  const [names, setNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.settings.get().then(s => { setSettings(s); if (isNew) setRateText(String(s.rates.spray)); }).catch(e => setErr(e.message));
    api.jobs.chemNames().then(setNames).catch(() => {});
    if (!isNew) api.jobs.get(id).then(j => {
      setF({ date: j.date, time: j.time, farmer: j.farmer, phone: j.phone, loc: j.loc, lat: j.lat, lng: j.lng, service: j.service,
        rai: j.rai, rate: j.rate, assistant: j.assistant, assistPay: j.assistPay, note: j.note, chems: j.chems, photos: j.photos });
      setRaiText(String(j.rai)); setRateText(String(j.rate)); setPayText(j.assistant ? String(j.assistPay) : '');
    }).catch(e => setErr(e.message)).finally(() => setLoading(false));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const up = (p: Partial<JobInput>) => setF(x => ({ ...x, ...p }));
  const setChem = (i: number, p: Partial<Chem>) => up({ chems: f.chems.map((c, k) => (k === i ? { ...c, ...p } : c)) });
  const rai = Number(raiText) || 0, rate = Number(rateText) || 0;
  const autoPay = f.assistant && settings ? Math.round(rai * settings.assistRate) : 0;
  const pay = payText === '' ? autoPay : Number(payText) || 0;
  const closed = settings?.closedDays.includes(f.date);

  const save = async () => {
    if (!f.farmer.trim()) { setErr('ใส่ชื่อเกษตรกร'); return; }
    if (rai <= 0) { setErr('ใส่จำนวนไร่'); return; }
    if (!/^\d{2}:\d{2}$/.test(f.time)) { setErr('เวลาต้องเป็นรูปแบบ 07:30'); return; }
    setBusy(true); setErr(null);
    const input: JobInput = { ...f, rai, rate, assistPay: f.assistant ? pay : 0,
      chems: f.service === 'spray' ? f.chems : [], photos: f.service === 'spray' ? f.photos : [] };
    try {
      const r = isNew ? await api.jobs.create(input) : await api.jobs.update(id, input);
      const back = () => router.dismissTo({ pathname: '/', params: { date: r.job.date } });
      if (r.warnings.length) Alert.alert('บันทึกแล้ว แต่มีข้อควรระวัง', r.warnings.join('\n'), [{ text: 'ตกลง', onPress: back }]);
      else back();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  const remove = () => Alert.alert('ลบคิวนี้ถาวร?', f.farmer, [{ text: 'ไม่' }, {
    text: 'ลบ', style: 'destructive', onPress: async () => {
      try { await api.jobs.remove(id); router.back(); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    },
  }]);

  if (loading) return <Screen><ActivityIndicator color={C.grn} style={{ marginTop: 40 }} /></Screen>;

  return (
    <Screen>
      <Stack.Screen options={{ title: isNew ? 'จดคิวใหม่' : 'แก้ไขคิว' }} />
      <View style={{ padding: 14 }}>
        <Field label="ชื่อเกษตรกร"><Input value={f.farmer} onChangeText={v => up({ farmer: v })} placeholder="เช่น สมชาย ใจดี" /></Field>
        <Row gap={10} style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}><Field label="เบอร์โทร"><Input value={f.phone} onChangeText={v => up({ phone: v })} keyboardType="phone-pad" /></Field></View>
          <View style={{ flex: 1 }}><Field label="ชื่อแปลง/ตำบล"><Input value={f.loc} onChangeText={v => up({ loc: v })} placeholder="ต.หนองบัว นาโคก" /></Field></View>
        </Row>
        <FarmerHistory farmer={f.farmer} phone={f.phone} excludeId={isNew ? undefined : id}
          onUseChems={chems => { up({ service: 'spray', chems }); if (settings) setRateText(String(settings.rates.spray)); }} />
        <Field label="พิกัดแปลง"><LocationPicker lat={f.lat} lng={f.lng} onChange={(lat, lng) => up({ lat, lng })} /></Field>

        <Field label="ประเภทงาน">
          <Seg value={f.service} onChange={(k: ServiceKey) => { up({ service: k }); if (settings) setRateText(String(settings.rates[k])); }}
            options={(Object.keys(SERVICES) as ServiceKey[]).map(k => ({ key: k, label: SERVICES[k].name, color: SERVICES[k].color }))} />
        </Field>

        {f.service === 'spray' && (
          <Card style={{ marginBottom: 12 }}>
            <T b style={{ marginBottom: 8 }}>ยาที่ใช้ฉีด</T>
            {f.chems.map((c, i) => (
              <View key={i} style={{ marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderColor: C.line }}>
                <Seg value={c.type} onChange={(t: ChemType) => setChem(i, { type: t })}
                  options={(Object.keys(CHEM_TYPES) as ChemType[]).map(k => ({ key: k, label: CHEM_TYPES[k].name, color: CHEM_TYPES[k].color }))} />
                <Row style={{ marginTop: 8 }}>
                  <Input style={{ flex: 2, minWidth: 0 }} value={c.name} onChangeText={v => setChem(i, { name: v })} placeholder="ชื่อยา/สารสำคัญ" />
                  <Input style={{ flex: 1, minWidth: 0 }} value={c.dose} onChangeText={v => setChem(i, { dose: v })} placeholder="ซีซี/ไร่" />
                  <Btn small kind="danger" title="ลบ" onPress={() => up({ chems: f.chems.filter((_, k) => k !== i) })} />
                </Row>
                {c.name.length > 0 && names.filter(n => n !== c.name && n.includes(c.name)).length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {names.filter(n => n !== c.name && n.includes(c.name)).slice(0, 4).map(n => (
                      <Pressable key={n} onPress={() => setChem(i, { name: n })} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: C.card2 }}><T size={13}>{n}</T></Pressable>
                    ))}
                  </View>
                )}
              </View>
            ))}
            <Btn small title="+ เพิ่ม/ผสมยา" onPress={() => up({ chems: [...f.chems, { type: 'hormone', name: '', dose: '' }] })} />
            <T mut style={{ marginTop: 12, marginBottom: 6 }}>รูปตัวอย่างยา/ฉลาก (สูงสุด 3 รูป)</T>
            <PhotoPicker folder="chems" photos={f.photos} onChange={p => up({ photos: p })} />
          </Card>
        )}

        <Field label="วันที่บิน"><ThaiDatePicker value={f.date} onChange={d => up({ date: d })} label="วันที่บิน" /></Field>
        <Row gap={10} style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}><Field label="เวลา (น.)"><Input value={f.time} onChangeText={v => up({ time: v })} placeholder="07:00" keyboardType="numbers-and-punctuation" maxLength={5} /></Field></View>
          <View style={{ flex: 1 }}><Field label="จำนวนไร่"><Input value={raiText} onChangeText={setRaiText} keyboardType="decimal-pad" /></Field></View>
          <View style={{ flex: 1 }}><Field label="ราคา/ไร่"><Input value={rateText} onChangeText={setRateText} keyboardType="decimal-pad" /></Field></View>
        </Row>

        <Field label="ผู้ช่วยนักบิน">
          <Seg value={f.assistant} onChange={v => { up({ assistant: v }); setPayText(''); }}
            options={[{ key: '', label: 'ไม่มี' }, ...(settings?.assistants ?? []).map(a => ({ key: a, label: a })),
              ...(f.assistant && !settings?.assistants.includes(f.assistant) ? [{ key: f.assistant, label: f.assistant }] : [])]} />
        </Field>
        {!!f.assistant && (
          <Field label={`ค่าจ้างผู้ช่วยงานนี้ (บาท)${payText === '' ? ` · คิดอัตโนมัติ ${settings?.assistRate ?? 0} บาท/ไร่` : ''}`}>
            <Input value={payText === '' ? String(autoPay) : payText} onChangeText={setPayText} keyboardType="decimal-pad" />
          </Field>
        )}
        <Field label="หมายเหตุ"><Input value={f.note} onChangeText={v => up({ note: v })} placeholder="เช่น ลูกค้าเตรียมสารเอง" /></Field>

        {closed && <ErrorBox text="วันนี้ตั้งค่าไว้ว่าไม่รับงาน ยังบันทึกได้ แต่ควรแจ้งลูกค้า" />}
        <Card style={{ marginBottom: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}><T>ค่าจ้างงานนี้</T><T b size={18}>{baht(rai * rate)}</T></Row>
          {!!f.assistant && <T mut>หักค่าผู้ช่วยแล้วเหลือ {baht(rai * rate - pay)}</T>}
        </Card>
        <ErrorBox text={err} />
        <Btn kind="primary" busy={busy} title="บันทึกคิว" onPress={save} />
        {!isNew && <Btn kind="danger" style={{ marginTop: 10 }} title="ลบคิวนี้ถาวร" onPress={remove} />}
      </View>
    </Screen>
  );
}
