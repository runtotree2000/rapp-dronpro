import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Switch, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { PaySheet, ReceiptSheet, ResultSheet } from '@/components/JobSheets';
import { Thumbs } from '@/components/PhotoPicker';
import { Btn, C, Card, Chip, Dot, ErrorBox, Row, Screen, T } from '@/components/ui';
import { api } from '@/lib/api';
import { CHEM_TYPES, loadColor, PREFLIGHT, RATINGS, SERVICES } from '@/lib/catalog';
import { addDays, baht, navUrl, parse, thDate, today, WD } from '@/lib/thai';
import type { Job, ServiceKey } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

export default function Queue() {
  const params = useLocalSearchParams<{ date?: string }>();
  const t = today();
  const [sel, setSel] = useState(params.date ?? t);
  useEffect(() => { if (params.date) setSel(params.date); }, [params.date]);

  // ดึงคิว 2 วันก่อนถึง 11 วันหน้า (สำหรับแถบวันที่) + การตั้งค่า
  const from = addDays(t, -2), to = addDays(t, 11);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(t, i - 2)), [t]);
  const strip = useLoad(() => api.jobs.list(from, to), [from, to]);
  const dayLoad = useLoad(() => (sel >= from && sel <= to ? Promise.resolve(null) : api.jobs.list(sel)), [sel]);
  const settings = useLoad(() => api.settings.get(), []);

  const all = strip.data ?? [];
  const dayJobs = (dayLoad.data ?? all.filter(j => j.date === sel)).slice().sort((a, b) => a.time.localeCompare(b.time));
  const active = dayJobs.filter(j => j.status !== 'cancel');
  const rai = active.reduce((a, j) => a + j.rai, 0);
  const amount = active.reduce((a, j) => a + j.gross, 0);
  const maxRai = settings.data?.maxRai ?? 300;
  const closed = settings.data?.closedDays.includes(sel) ?? false;

  const [pay, setPay] = useState<Job | null>(null);
  const [res, setRes] = useState<Job | null>(null);
  const [rcpt, setRcpt] = useState<Job | null>(null);

  const replace = (j: Job) => {
    strip.setData(d => d?.map(x => (x.id === j.id ? j : x)) ?? d);
    dayLoad.setData(d => d?.map(x => (x.id === j.id ? j : x)) ?? d);
  };
  const act = async (fn: () => Promise<Job>) => {
    try { replace(await fn()); } catch (e) { Alert.alert('ทำรายการไม่สำเร็จ', e instanceof Error ? e.message : String(e)); }
  };
  const toggleClosed = async (v: boolean) => {
    try {
      const closedDays = v ? await api.calendar.close(sel) : await api.calendar.open(sel);
      settings.setData(s => (s ? { ...s, closedDays } : s));
    } catch (e) { Alert.alert('บันทึกไม่สำเร็จ', e instanceof Error ? e.message : String(e)); }
  };

  return (
    <Screen>
      {/* สรุปของวันที่เลือก */}
      <View style={{ margin: 12, padding: 16, borderRadius: 24, backgroundColor: '#17392b', borderWidth: 1, borderColor: C.line }}>
        <T color={C.grn} b>DronePro Schedule</T>
        <T b size={32}>คิวงาน</T>
        <T mut>{thDate(sel)}{sel === t ? ' · วันนี้' : ''}</T>
        <Row style={{ marginTop: 12, alignItems: 'stretch' }} gap={10}>
          <Card style={{ flex: 1, backgroundColor: 'rgba(10,22,18,.7)' }}>
            <T mut>งานวันนี้</T>
            <T b size={28}>{active.length} งาน</T>
            <T mut>รวม {rai.toLocaleString()} ไร่</T>
            <T mut style={{ marginTop: 6 }}>คาดว่าจะได้</T>
            <T b color={C.grn}>{baht(amount)}</T>
          </Card>
          <Card style={{ flex: 1, backgroundColor: 'rgba(10,22,18,.7)' }}>
            <T color={C.grn} size={13}>สรุปงานวันนี้</T>
            {(Object.keys(SERVICES) as ServiceKey[]).map(k => (
              <Row key={k} style={{ paddingVertical: 5 }}>
                <Dot color={SERVICES[k].color} /><T style={{ flex: 1 }} size={14}>{SERVICES[k].name}</T>
                <T b size={14}>{active.filter(j => j.service === k).reduce((a, j) => a + j.rai, 0)} ไร่</T>
              </Row>
            ))}
            <T mut size={12}>ใช้ไป {Math.round((rai / maxRai) * 100)}% ของ {maxRai} ไร่/วัน</T>
          </Card>
        </Row>
      </View>

      <Row style={{ marginHorizontal: 12 }} gap={10}>
        <Btn style={{ flex: 1 }} title="กลับมาวันนี้" onPress={() => setSel(t)} />
        <Btn style={{ flex: 1 }} kind="primary" title="+ จดคิวใหม่" onPress={() => router.push({ pathname: '/job/[id]', params: { id: 'new', date: sel } })} />
      </Row>

      {/* แถบวันที่ */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 12 }}>
        {days.map(d => {
          const n = all.filter(j => j.date === d && j.status !== 'cancel').length;
          const off = settings.data?.closedDays.includes(d);
          const on = d === sel;
          return (
            <Pressable key={d} onPress={() => setSel(d)} accessibilityState={{ selected: on }}
              style={{ width: 62, borderRadius: 18, paddingVertical: 8, alignItems: 'center', backgroundColor: on ? C.grn : C.card, borderWidth: 1, borderColor: C.line }}>
              <T size={12} color={on ? C.onGrn : C.mut}>{WD[parse(d).getDay()]}</T>
              <T b size={22} color={on ? C.onGrn : C.ink}>{parse(d).getDate()}</T>
              {off ? <T size={11} color={on ? C.onGrn : C.red}>ปิด</T>
                : n > 0 ? <View style={{ minWidth: 26, height: 26, borderRadius: 13, backgroundColor: loadColor(n), alignItems: 'center', justifyContent: 'center' }}><T b color="#fff" size={13}>{n}</T></View>
                : <T size={13} color={on ? C.onGrn : C.mut}>·</T>}
            </Pressable>
          );
        })}
      </ScrollView>

      <Row style={{ marginHorizontal: 12 }} gap={8}>
        <Card style={{ flex: 1, padding: 12 }}><T mut>รอทำ</T><T b size={20}>{active.filter(j => j.status === 'pending').length} งาน</T></Card>
        <Card style={{ flex: 1, padding: 12 }}><T mut>เสร็จแล้ว</T><T b size={20}>{active.filter(j => j.status === 'done').length} งาน</T></Card>
      </Row>

      <Card style={{ margin: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: closed ? '#5a2a2a' : C.line, backgroundColor: closed ? '#2a1616' : C.card }}>
        <View style={{ flex: 1 }}>
          <T b>{closed ? 'ไม่รับงานทั้งวัน' : 'เปิดรับงาน'}</T>
          <T mut>{closed ? 'ระบบจะเตือนเมื่อจดคิวในวันนี้' : 'ปิดได้เมื่อฝนตก โดรนเข้าซ่อม หรือคิวเต็ม'}</T>
        </View>
        <Switch value={closed} onValueChange={toggleClosed} trackColor={{ true: C.red, false: '#3a4440' }} accessibilityLabel="ปิดรับงานวันนี้" />
      </Card>

      <ErrorBox text={strip.error || dayLoad.error} />
      <T b style={{ marginHorizontal: 12, marginTop: 6 }}>รายการคิว</T>
      {dayJobs.length === 0 && !strip.loading && (
        <View style={{ margin: 12, padding: 24, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, alignItems: 'center' }}>
          <T mut>ยังไม่มีคิววันนี้</T>
        </View>
      )}
      {dayJobs.map(j => (
        <JobCard key={j.id} j={j}
          onComplete={() => act(() => api.jobs.complete(j.id))}
          onCancel={() => Alert.alert('ยกเลิกคิวนี้?', j.farmer, [{ text: 'ไม่' }, { text: 'ยกเลิกคิว', style: 'destructive', onPress: () => act(() => api.jobs.cancel(j.id)) }])}
          onReopen={() => act(() => api.jobs.reopen(j.id))}
          onUndoPay={() => act(() => api.jobs.undoPay(j.id))}
          onPay={() => setPay(j)} onResult={() => setRes(j)} onReceipt={() => setRcpt(j)} />
      ))}

      <PaySheet job={pay} onClose={() => setPay(null)} onDone={j => { replace(j); setPay(null); if (j.paid) setRcpt(j); }} />
      <ResultSheet job={res} onClose={() => setRes(null)} onDone={j => { replace(j); setRes(null); }} />
      <ReceiptSheet job={rcpt} onClose={() => setRcpt(null)} />
    </Screen>
  );
}

function JobCard({ j, onComplete, onCancel, onReopen, onUndoPay, onPay, onResult, onReceipt }: {
  j: Job; onComplete: () => void; onCancel: () => void; onReopen: () => void; onUndoPay: () => void;
  onPay: () => void; onResult: () => void; onReceipt: () => void;
}) {
  const ready = j.checks.length === PREFLIGHT.length;
  const status = j.status === 'done' ? 'เสร็จ' : j.status === 'cancel' ? 'ยกเลิก' : ready ? 'พร้อมบิน' : 'รอทำ';
  return (
    <Card style={{ marginHorizontal: 12, marginVertical: 6, borderLeftWidth: 5, borderLeftColor: SERVICES[j.service].color, opacity: j.status === 'cancel' ? 0.5 : 1 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T b size={17} style={{ flex: 1 }} numberOfLines={1}>{j.time} · {j.farmer}</T>
        <Chip label={status} />
      </Row>
      <T mut size={14}>{SERVICES[j.service].name} {j.rai} ไร่ × {j.rate} = <T b size={14}>{baht(j.gross)}</T></T>
      <T mut size={14}>{j.loc}{j.lat != null ? ' · มีพิกัด' : ''}{j.phone ? ` · โทร ${j.phone}` : ''}</T>
      {j.assistant ? <T mut size={14}>ผู้ช่วยนักบิน {j.assistant} · ค่าจ้าง {baht(j.assistPay)}</T> : null}
      {j.service === 'spray' && j.chems.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {j.chems.map((c, i) => <Chip key={i} color={CHEM_TYPES[c.type].color} label={`${c.name || CHEM_TYPES[c.type].name}${c.dose ? ' · ' + c.dose : ''}`} />)}
        </View>
      )}
      <Thumbs photos={j.photos} />
      {j.status === 'done' && (
        <T size={14} color={j.paid ? C.grn : C.org} style={{ marginTop: 4 }}>
          {j.paid ? `รับเงินแล้ว ${baht(j.net)}${j.payMethod ? ' · ' + j.payMethod : ''}` : `ค้างชำระ ${baht(j.net)}`}{j.chemFee > 0 ? ` · ค่ายา ${baht(j.chemFee)}` : ''}{j.discount > 0 ? ` · ส่วนลด ${baht(j.discount)}` : ''}
        </T>
      )}
      {j.result && (
        <Row style={{ marginTop: 4 }}>
          <View style={{ backgroundColor: RATINGS[j.result.rating].color, borderRadius: 8, paddingHorizontal: 8 }}><T b size={13} color={C.onGrn}>{RATINGS[j.result.rating].name}</T></View>
          <T mut size={14} style={{ flex: 1 }}>{j.result.note}</T>
        </Row>
      )}
      {j.result && <Thumbs photos={j.result.photos} />}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        {j.status === 'pending' && <>
          <Btn small kind={ready ? 'default' : 'primary'} title={`ก่อนบิน · แผนที่ (${j.checks.length}/${PREFLIGHT.length})`} onPress={() => router.push({ pathname: '/preflight/[id]', params: { id: j.id } })} />
          <Btn small kind={ready ? 'primary' : 'default'} title="บินเสร็จ" onPress={onComplete} />
          {j.lat != null && <Btn small title="นำทาง" onPress={() => Linking.openURL(navUrl(j.lat!, j.lng!))} />}
          <Btn small title="แก้ไข/เลื่อน" onPress={() => router.push({ pathname: '/job/[id]', params: { id: j.id } })} />
          <Btn small kind="danger" title="ยกเลิก" onPress={onCancel} />
        </>}
        {j.status === 'done' && <>
          {!j.paid && <Btn small kind="primary" title="รับเงิน / ส่วนลด" onPress={onPay} />}
          <Btn small kind={j.paid ? 'primary' : 'default'} title={j.paid ? 'ใบเสร็จ' : 'ใบแจ้งยอด'} onPress={onReceipt} />
          {j.service === 'spray' && <Btn small kind={j.result ? 'default' : 'primary'} title={j.result ? 'แก้ผลการฉีด' : 'บันทึกผลการฉีด'} onPress={onResult} />}
          {j.paid && <Btn small title="แก้ส่วนลด" onPress={onPay} />}
          {j.paid && <Btn small title="ยกเลิกรับเงิน" onPress={onUndoPay} />}
          {!j.paid && <Btn small title="กลับเป็นรอทำ" onPress={onReopen} />}
        </>}
        {j.status === 'cancel' && <Btn small title="กลับเป็นรอทำ" onPress={onReopen} />}
      </View>
    </Card>
  );
}
