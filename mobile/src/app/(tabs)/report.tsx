import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { ThaiDatePicker } from '@/components/ThaiDatePicker';
import { Btn, C, Card, Dot, ErrorBox, Field, Input, Row, Screen, Seg, T } from '@/components/ui';
import { api } from '@/lib/api';
import { CHEM_TYPES, EXPENSE_CATS, EXPENSE_COLORS, RATINGS, SERVICES } from '@/lib/catalog';
import { addDays, addMonths, baht, parse, thDate, today, ymd } from '@/lib/thai';
import type { Rating } from '@/lib/types';
import { useLoad } from '@/lib/useLoad';

type Period = 'week' | 'month' | 'year';
const PL: Record<Period, string> = { week: 'สัปดาห์', month: 'เดือน', year: 'ปี' };

const shift = (p: Period, d: string, n: number) =>
  p === 'week' ? addDays(d, 7 * n) : p === 'month' ? addMonths(d, n) : ymd(new Date(parse(d).getFullYear() + n, 0, 1));

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  return <View style={{ height: 9, borderRadius: 5, backgroundColor: C.card2, overflow: 'hidden', marginTop: 3 }}>
    <View style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%`, height: '100%', backgroundColor: color, borderRadius: 5 }} />
  </View>;
}

export default function ReportScreen() {
  const [period, setPeriod] = useState<Period>('month');
  const [date, setDate] = useState(today());
  const rep = useLoad(() => api.reports.get(period, date), [period, date]);
  const exp = useLoad(async () => (rep.data && period !== 'year' ? api.expenses.list(rep.data.from, rep.data.to) : []), [rep.data, period]);
  const [openChem, setOpenChem] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [e, setE] = useState({ date: today(), cat: EXPENSE_CATS[1], amount: '', note: '' });
  const [saving, setSaving] = useState(false);

  const r = rep.data;
  const T0 = r?.totals;
  const maxRow = Math.max(1, ...(r?.buckets.map(b => Math.max(b.totals.received + b.totals.owed, b.totals.expense)) ?? [1]));
  const maxSvc = Math.max(1, ...(r?.byService.map(x => x.amount) ?? [1]));
  const maxCat = Math.max(1, ...(r?.byCategory.map(x => x.amount) ?? [1]));
  const rated = r?.byChem.reduce((a, x) => a + x.good + x.mid + x.bad, 0) ?? 0;
  const good = r?.byChem.reduce((a, x) => a + x.good, 0) ?? 0;

  const sharePdf = async () => {
    if (!r) return;
    setPdfBusy(true);
    try { await api.reports.sharePdf(period, date, `ราย${PL[period]} ${r.title}`); }
    catch (err) { Alert.alert('สร้าง PDF ไม่สำเร็จ', err instanceof Error ? err.message : String(err)); }
    finally { setPdfBusy(false); }
  };
  const addExpense = async () => {
    const amount = Number(e.amount);
    if (!(amount > 0)) { Alert.alert('ใส่จำนวนเงิน'); return; }
    setSaving(true);
    try { await api.expenses.create({ ...e, amount }); setE({ ...e, amount: '', note: '' }); rep.reload(); }
    catch (err) { Alert.alert('บันทึกไม่สำเร็จ', err instanceof Error ? err.message : String(err)); }
    finally { setSaving(false); }
  };
  const delExpense = (id: string) => Alert.alert('ลบรายจ่ายนี้?', undefined, [{ text: 'ไม่' }, {
    text: 'ลบ', style: 'destructive', onPress: async () => { await api.expenses.remove(id); rep.reload(); },
  }]);

  return (
    <Screen>
      <View style={{ margin: 12, padding: 16, borderRadius: 24, backgroundColor: '#17392b', borderWidth: 1, borderColor: C.line }}>
        <T b size={28}>รายงานรายรับ-รายจ่าย</T>
        <View style={{ marginTop: 10 }}>
          <Seg value={period} onChange={(p: Period) => { setPeriod(p); setDate(today()); }}
            options={(Object.keys(PL) as Period[]).map(k => ({ key: k, label: 'ราย' + PL[k] }))} />
        </View>
        <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
          <Btn small title="‹" onPress={() => setDate(shift(period, date, -1))} />
          <T b size={16} style={{ flex: 1, textAlign: 'center' }}>{r?.title ?? '…'}</T>
          <Btn small title="›" onPress={() => setDate(shift(period, date, 1))} />
        </Row>
        {T0 && <Card style={{ marginTop: 12, backgroundColor: 'rgba(10,22,18,.7)' }}>
          <T mut>กำไรสุทธิ (เงินที่รับแล้ว − รายจ่ายทั้งหมด)</T>
          <T b size={34} color={T0.profit >= 0 ? C.grn : C.red}>{baht(T0.profit)}</T>
          <T mut>บิน {T0.jobs} งาน · {T0.rai.toLocaleString()} ไร่ · กำไรเฉลี่ย {T0.rai ? baht(T0.profit / T0.rai) : '฿0'}/ไร่</T>
        </Card>}
        <Btn kind="primary" style={{ marginTop: 10 }} busy={pdfBusy} disabled={!r} title={`ส่งออกรายงานเป็น PDF`} onPress={sharePdf} />
      </View>
      <ErrorBox text={rep.error} />

      {T0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: 12 }}>
        {[
          ['รับเงินแล้ว', baht(T0.received), C.grn], ['รายจ่ายรวม', baht(T0.expense), C.red],
          ['ค่าผู้ช่วยนักบิน', baht(T0.assistPay), C.pur], ['ค้างรับ', baht(T0.owed), C.org],
          ['ส่วนลดที่ให้', baht(T0.discount), C.yel], ['ค่ายาที่เก็บจากลูกค้า', baht(T0.chemFee ?? 0), C.ink],
          ['ผลการฉีดได้ผลดี', rated ? `${Math.round((good / rated) * 100)}%` : '–', C.grn],
        ].map(([l, v, c]) => (
          <Card key={l} style={{ flexBasis: '47%', flexGrow: 1, padding: 12 }}><T mut>{l}</T><T b size={20} color={c}>{v}</T></Card>
        ))}
      </View>}

      {r && <>
        <T b style={{ margin: 12, marginBottom: 6 }}>แยกตาม{period === 'year' ? 'เดือน' : period === 'month' ? 'ช่วงวันที่' : 'วัน'}</T>
        <Card style={{ marginHorizontal: 12 }}>
          <Row gap={14} style={{ marginBottom: 6 }}>
            <Row gap={4}><Dot color={C.grn} /><T mut size={12}>รายรับ</T></Row>
            <Row gap={4}><Dot color={C.org} /><T mut size={12}>ค้างรับ</T></Row>
            <Row gap={4}><Dot color={C.red} /><T mut size={12}>รายจ่าย</T></Row>
          </Row>
          {r.buckets.map(b => (
            <Row key={b.from} style={{ paddingVertical: 6, borderBottomWidth: 1, borderColor: C.line }}>
              <View style={{ width: 64 }}><T size={14}>{b.label}</T><T mut size={11}>{b.totals.rai} ไร่</T></View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' }}>
                  <View style={{ width: `${(b.totals.received / maxRow) * 100}%`, backgroundColor: C.grn }} />
                  <View style={{ width: `${(b.totals.owed / maxRow) * 100}%`, backgroundColor: C.org }} />
                </View>
                <View style={{ height: 8, borderRadius: 4, marginTop: 3, width: `${(b.totals.expense / maxRow) * 100}%`, backgroundColor: C.red }} />
              </View>
              <T b size={14} color={b.totals.profit >= 0 ? C.grn : C.red}>{baht(b.totals.profit)}</T>
            </Row>
          ))}
        </Card>

        <T b style={{ margin: 12, marginBottom: 6 }}>รายได้ตามประเภทงาน (รวมค่ายา)</T>
        <Card style={{ marginHorizontal: 12 }}>
          {r.byService.map(x => (
            <View key={x.key} style={{ marginVertical: 5 }}>
              <Row style={{ justifyContent: 'space-between' }}><T size={14}>{x.name} · {x.rai} ไร่</T><T b size={14}>{baht(x.amount)}</T></Row>
              <Bar value={x.amount} max={maxSvc} color={SERVICES[x.key].color} />
            </View>
          ))}
        </Card>

        <T b style={{ margin: 12, marginBottom: 6 }}>สรุปตามประเภทยา</T>
        <Card style={{ marginHorizontal: 12 }}>
          {r.byChem.length === 0 && <T mut>ยังไม่มีงานฉีดพ่นที่ระบุยาในช่วงนี้</T>}
          {r.byChem.map(x => {
            const n = x.jobs || 1, open = openChem === x.key;
            return (
              <View key={x.key} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
                <Pressable onPress={() => setOpenChem(open ? null : x.key)} accessibilityState={{ expanded: open }}>
                  <Row>
                    <Dot color={CHEM_TYPES[x.key].color} size={12} />
                    <View style={{ flex: 1 }}><T b>{x.name}</T><T mut>{x.jobs} งาน · {x.rai} ไร่ · {baht(x.amount)}</T></View>
                    <T b color={C.grn}>{x.goodPercent != null ? `${x.goodPercent}% ดี` : '–'}</T>
                  </Row>
                  <View style={{ flexDirection: 'row', height: 9, borderRadius: 5, overflow: 'hidden', marginTop: 6, backgroundColor: C.card2 }}>
                    {(['good', 'mid', 'bad'] as Rating[]).map(k => <View key={k} style={{ width: `${(x[k] / n) * 100}%`, backgroundColor: RATINGS[k].color }} />)}
                  </View>
                  <T mut size={12}>ได้ผลดี {x.good} · พอใช้ {x.mid} · ไม่ได้ผล {x.bad} · ยังไม่บันทึก {x.notRated}</T>
                </Pressable>
                {open && x.products.map(p => (
                  <Row key={p.name} style={{ paddingVertical: 4, paddingLeft: 20 }}>
                    <T size={14} style={{ flex: 1 }}>{p.name}</T>
                    <T mut size={13}>{p.jobs} งาน · {p.rai} ไร่ · {p.rated ? `ดี ${p.good}/${p.rated}` : 'ยังไม่มีผล'}</T>
                  </Row>
                ))}
              </View>
            );
          })}
        </Card>

        <T b style={{ margin: 12, marginBottom: 6 }}>รายจ่ายตามหมวด</T>
        <Card style={{ marginHorizontal: 12 }}>
          {r.byCategory.length === 0 && <T mut>ยังไม่มีรายจ่ายช่วงนี้</T>}
          {r.byCategory.map(x => (
            <View key={x.cat} style={{ marginVertical: 5 }}>
              <Row style={{ justifyContent: 'space-between' }}><T size={14}>{x.cat}</T><T b size={14}>{baht(x.amount)}</T></Row>
              <Bar value={x.amount} max={maxCat} color={EXPENSE_COLORS[EXPENSE_CATS.indexOf(x.cat)] ?? C.mut} />
            </View>
          ))}
        </Card>

        {r.byAssistant.length > 0 && <>
          <T b style={{ margin: 12, marginBottom: 6 }}>ค่าจ้างผู้ช่วยนักบิน รายคน</T>
          <Card style={{ marginHorizontal: 12 }}>
            {r.byAssistant.map(a => (
              <Row key={a.name} style={{ paddingVertical: 6 }}>
                <Dot color={C.pur} /><View style={{ flex: 1 }}><T b>{a.name}</T><T mut>{a.jobs} งาน · {a.rai} ไร่</T></View><T b>{baht(a.pay)}</T>
              </Row>
            ))}
          </Card>
        </>}
      </>}

      <T b style={{ margin: 12, marginBottom: 6 }}>บันทึกรายจ่ายอื่น</T>
      <Card style={{ marginHorizontal: 12 }}>
        <Field label="วันที่"><ThaiDatePicker value={e.date} onChange={d => setE({ ...e, date: d })} label="วันที่จ่าย" /></Field>
        <Field label="หมวด"><Seg value={e.cat} onChange={c => setE({ ...e, cat: c })} options={EXPENSE_CATS.map(c => ({ key: c, label: c }))} /></Field>
        <Row gap={10} style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}><Field label="จำนวนเงิน"><Input keyboardType="decimal-pad" value={e.amount} onChangeText={v => setE({ ...e, amount: v })} /></Field></View>
          <View style={{ flex: 2 }}><Field label="รายละเอียด"><Input value={e.note} onChangeText={v => setE({ ...e, note: v })} /></Field></View>
        </Row>
        <T mut size={12} style={{ marginBottom: 8 }}>ค่าผู้ช่วยที่ผูกกับคิวงานจะถูกนับให้อัตโนมัติเมื่อกด “บินเสร็จ”</T>
        <Btn kind="primary" busy={saving} title="+ เพิ่มรายจ่าย" onPress={addExpense} />
      </Card>

      {period !== 'year' && (exp.data?.length ?? 0) > 0 && <>
        <T b style={{ margin: 12, marginBottom: 6 }}>รายจ่ายที่บันทึกเอง ({exp.data!.length})</T>
        <Card style={{ marginHorizontal: 12 }}>
          {exp.data!.slice().reverse().map(x => (
            <Row key={x.id} style={{ paddingVertical: 6, borderBottomWidth: 1, borderColor: C.line }}>
              <View style={{ flex: 1 }}><T size={14}>{x.cat}{x.note ? ' · ' + x.note : ''}</T><T mut size={12}>{thDate(x.date)}</T></View>
              <T b color={C.red}>−{baht(x.amount)}</T>
              <Btn small kind="danger" title="ลบ" onPress={() => delExpense(x.id)} />
            </Row>
          ))}
        </Card>
      </>}
    </Screen>
  );
}
