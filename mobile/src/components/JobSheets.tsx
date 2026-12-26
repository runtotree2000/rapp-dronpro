import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/lib/alert';
import { api } from '@/lib/api';
import { CHEM_TYPES, PAY_CREDIT, PAY_METHODS, RATINGS, SERVICES } from '@/lib/catalog';
import { addDays, baht, thDate } from '@/lib/thai';
import type { Job, Rating } from '@/lib/types';
import { PhotoPicker } from './PhotoPicker';
import { ThaiDatePicker } from './ThaiDatePicker';
import { Btn, C, Card, ErrorBox, Field, Input, Row, Seg, Sheet, T } from './ui';

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** รับเงิน + ส่วนลด */
export function PaySheet({ job, onClose, onDone }: { job: Job | null; onClose: () => void; onDone: (j: Job) => void }) {
  const [mode, setMode] = useState<'baht' | 'pct'>('baht');
  const [val, setVal] = useState('');
  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [note, setNote] = useState('');
  const [chems, setChems] = useState<{ name: string; amount: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!job) return;
    setMode('baht'); setVal(job.discount ? String(job.discount) : ''); setMethod(job.payMethod || PAY_METHODS[0]);
    setNote(job.payNote || ''); setErr(null);
    // ค่ายา: ใช้ที่เคยบันทึกไว้ ถ้ายังไม่มีให้ตั้งต้นจากยาที่ใช้ในคิว (ช่องราคาว่าง = ลูกค้าเตรียมยาเอง)
    setChems(job.chemItems?.length
      ? job.chemItems.map(c => ({ name: c.name, amount: String(c.amount) }))
      : job.chems.map(c => ({ name: c.name || CHEM_TYPES[c.type].name, amount: '' })));
  }, [job]);
  if (!job) return null;

  const gross = job.gross;
  const chemFee = chems.reduce((a, c) => a + (Number(c.amount) || 0), 0);
  const total = gross + chemFee;
  const num = Number(val) || 0;
  const disc = Math.min(total, Math.max(0, mode === 'pct' ? Math.round(total * num / 100) : num));
  const setChem = (i: number, p: Partial<{ name: string; amount: string }>) => setChems(cs => cs.map((c, k) => (k === i ? { ...c, ...p } : c)));
  const quick: [string, () => void][] = [
    ['ไม่ลด', () => { setMode('baht'); setVal(''); }],
    ['ลด 5%', () => { setMode('pct'); setVal('5'); }],
    ['ลด 10%', () => { setMode('pct'); setVal('10'); }],
    ['ปัดลงหลักร้อย', () => { setMode('baht'); setVal(String(Math.round(total) % 100)); }],
    ['ลด 2 บาท/ไร่', () => { setMode('baht'); setVal(String(Math.round(job.rai * 2))); }],
  ];
  const save = async () => {
    setBusy(true); setErr(null);
    const chemItems = chems.map(c => ({ name: c.name.trim(), amount: Number(c.amount) || 0 })).filter(c => c.amount > 0);
    try { onDone(await api.jobs.pay(job.id, { discountType: mode, discountValue: num, method, note, chemItems })); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const line = (label: string, value: string, opt?: { b?: boolean; color?: string; size?: number }) => (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 2 }}>
      <T b={opt?.b} color={opt?.color} size={opt?.size}>{label}</T><T b={opt?.b} color={opt?.color} size={opt?.size}>{value}</T>
    </Row>
  );

  return (
    <Sheet visible title={`รับเงิน · ${job.farmer}`} onClose={onClose}>
      <Card style={{ marginBottom: 10 }}>
        {line(`ค่าบริการ${SERVICES[job.service].name} ${job.rai} ไร่ × ${job.rate}`, baht(gross))}
      </Card>

      <Field label="ค่ายา (เว้นว่างถ้าลูกค้าเตรียมยาเอง)">
        {chems.map((c, i) => (
          <Row key={i} style={{ marginBottom: 6 }}>
            <Input style={{ flex: 2, minWidth: 0 }} value={c.name} onChangeText={v => setChem(i, { name: v })} placeholder="ชื่อยา" />
            <Input style={{ flex: 1, minWidth: 0 }} value={c.amount} onChangeText={v => setChem(i, { amount: v })} keyboardType="decimal-pad" placeholder="บาท" />
            <Btn small kind="danger" title="ลบ" onPress={() => setChems(cs => cs.filter((_, k) => k !== i))} />
          </Row>
        ))}
        <Btn small title="+ เพิ่มรายการค่ายา" onPress={() => setChems(cs => [...cs, { name: '', amount: '' }])} />
      </Field>

      <Field label="ส่วนลดด่วน">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{quick.map(([t, fn]) => <Btn key={t} small title={t} onPress={fn} />)}</View>
      </Field>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}><Field label={mode === 'pct' ? 'ลด (% ของยอดรวม)' : 'ลด (บาท)'}><Input keyboardType="decimal-pad" value={val} onChangeText={setVal} placeholder="0" /></Field></View>
        <View style={{ flex: 1 }}><Field label="หน่วย"><Seg value={mode} onChange={setMode} options={[{ key: 'baht', label: 'บาท' }, { key: 'pct', label: '%' }]} /></Field></View>
      </Row>
      <Field label="ช่องทางรับเงิน"><Seg value={method} onChange={setMethod} options={PAY_METHODS.map(m => ({ key: m, label: m }))} /></Field>
      <Field label="หมายเหตุ"><Input value={note} onChangeText={setNote} placeholder="เช่น ลูกค้าประจำ ลดให้" /></Field>

      <Card style={{ marginBottom: 12 }}>
        {line('ค่าบริการ', baht(gross))}
        {line('ค่ายา', baht(chemFee))}
        {line('รวม', baht(total), { b: true })}
        {disc > 0 && line('ส่วนลด', '−' + baht(disc), { color: C.red })}
        <View style={{ borderTopWidth: 1, borderColor: C.line, marginTop: 6, paddingTop: 6 }}>
          {line('ยอดรับสุทธิ', baht(total - disc), { b: true, color: C.grn, size: 20 })}
        </View>
      </Card>
      <ErrorBox text={err} />
      <Btn kind="primary" busy={busy} onPress={save} title={method === PAY_CREDIT ? 'บันทึกยอด (ยังค้างชำระ)' : 'ยืนยันรับเงิน'} />
    </Sheet>
  );
}

/** ผลลัพธ์การฉีด */
export function ResultSheet({ job, onClose, onDone }: { job: Job | null; onClose: () => void; onDone: (j: Job) => void }) {
  const [rating, setRating] = useState<Rating>('good');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!job) return;
    const r = job.result;
    setRating(r?.rating ?? 'good'); setDate(r?.date ?? addDays(job.date, 5)); setNote(r?.note ?? ''); setPhotos(r?.photos ?? []); setErr(null);
  }, [job]);
  if (!job) return null;

  const save = async () => {
    setBusy(true); setErr(null);
    try { onDone(await api.jobs.result(job.id, { rating, date, note, photos })); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const chems = job.chems.map(c => `${CHEM_TYPES[c.type].name} ${c.name}`).join(' + ') || 'ไม่ได้ระบุยา';

  return (
    <Sheet visible title={`ผลการฉีด · ${job.farmer}`} onClose={onClose}>
      <T mut style={{ marginBottom: 10 }}>{chems} · {job.rai} ไร่ · บินเมื่อ {thDate(job.date)}</T>
      <Field label="ผลลัพธ์">
        <Seg value={rating} onChange={setRating} options={(Object.keys(RATINGS) as Rating[]).map(k => ({ key: k, label: RATINGS[k].name, color: RATINGS[k].color }))} />
      </Field>
      <Field label="วันที่ตามผล">{date ? <ThaiDatePicker value={date} onChange={setDate} label="วันที่ตามผล" /> : null}</Field>
      <Field label="รายละเอียดผล"><Input multiline value={note} onChangeText={setNote} placeholder="เช่น หนอนลดลง 80% / ฝนตกหลังพ่น 2 ชม." /></Field>
      <Field label="รูปหลังฉีด"><PhotoPicker folder="results" photos={photos} onChange={setPhotos} /></Field>
      <ErrorBox text={err} />
      <Btn kind="primary" busy={busy} onPress={save} title="บันทึกผล" />
    </Sheet>
  );
}

/** ใบเสร็จ: ส่งเป็นรูป / PDF / ข้อความ (สร้างที่ API) */
export function ReceiptSheet({ job, onClose }: { job: Job | null; onClose: () => void }) {
  const [busy, setBusy] = useState<'' | 'png' | 'pdf' | 'text'>('');
  if (!job) return null;

  const share = async (format: 'png' | 'pdf') => {
    setBusy(format);
    try { await api.jobs.shareReceipt(job, format); }
    catch (e) { Alert.alert('สร้างใบเสร็จไม่สำเร็จ', errMsg(e)); } finally { setBusy(''); }
  };
  const copy = async () => {
    setBusy('text');
    try { await Clipboard.setStringAsync(await api.jobs.receiptText(job.id)); Alert.alert('คัดลอกแล้ว', 'วางในแชตลูกค้าได้เลย'); }
    catch (e) { Alert.alert('คัดลอกไม่สำเร็จ', errMsg(e)); } finally { setBusy(''); }
  };

  return (
    <Sheet visible title={job.paid ? 'ใบเสร็จรับเงิน' : 'ใบแจ้งยอดชำระ'} onClose={onClose}>
      <Card style={{ backgroundColor: '#fff', marginBottom: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T b color="#1f7a4a" size={18}>{job.paid ? 'ใบเสร็จรับเงิน' : 'ใบแจ้งยอดชำระ'}</T>
          <T b color={job.paid ? '#1f7a4a' : '#d35400'}>{job.paid ? 'ชำระแล้ว' : 'ค้างชำระ'}</T>
        </Row>
        <T color="#333">เลขที่ {job.receiptNo ?? '-'} · {thDate(job.paidAt ?? job.date)}</T>
        <T color="#111" style={{ marginTop: 6 }}>{job.farmer} · {SERVICES[job.service].name} {job.rai} ไร่</T>
        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><T color="#333">ค่าบริการ</T><T color="#333">{baht(job.gross)}</T></Row>
        {(job.chemItems ?? []).map((c, i) => <Row key={i} style={{ justifyContent: 'space-between' }}><T color="#333">ค่ายา {c.name}</T><T color="#333">{baht(c.amount)}</T></Row>)}
        <Row style={{ justifyContent: 'space-between' }}><T b color="#333">รวม</T><T b color="#333">{baht(job.total)}</T></Row>
        {job.discount > 0 && <Row style={{ justifyContent: 'space-between' }}><T color="#c0392b">ส่วนลด</T><T color="#c0392b">−{baht(job.discount)}</T></Row>}
        <Row style={{ justifyContent: 'space-between', marginTop: 4 }}><T b color="#111" size={18}>สุทธิ</T><T b color="#111" size={18}>{baht(job.net)}</T></Row>
      </Card>
      <View style={{ gap: 8 }}>
        <Btn kind="primary" title="ส่งเป็นรูป (เช่น LINE)" busy={busy === 'png'} onPress={() => share('png')} />
        <Btn title="ส่งเป็น PDF" busy={busy === 'pdf'} onPress={() => share('pdf')} />
        <Btn title="คัดลอกเป็นข้อความ" busy={busy === 'text'} onPress={copy} />
      </View>
      <T mut style={{ marginTop: 10 }}>กดส่งแล้วจะเปิดเมนูแชร์ของเครื่อง เลือก LINE หรือแอปอื่นได้เลย</T>
    </Sheet>
  );
}
