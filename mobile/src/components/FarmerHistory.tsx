import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { CHEM_TYPES, RATINGS, SERVICES } from '@/lib/catalog';
import { baht, parse, thDate, today } from '@/lib/thai';
import type { Chem, Job } from '@/lib/types';
import { Thumbs } from './PhotoPicker';
import { Btn, C, Card, Chip, Row, T } from './ui';

const daysAgo = (d: string) => Math.round((parse(today()).getTime() - parse(d).getTime()) / 86400000);

/**
 * ประวัติงานของลูกค้าคนนี้ (ค้นจากชื่อหรือเบอร์โทร) แสดงในหน้าจดคิว
 * เห็นว่าเคยฉีดยาอะไร เมื่อไร ได้ผลแค่ไหน และกด "ใช้ยาชุดนี้" เพื่อคัดลอกยาเข้าคิวใหม่ได้
 */
export function FarmerHistory({ farmer, phone, excludeId, onUseChems }:
  { farmer: string; phone: string; excludeId?: string; onUseChems: (chems: Chem[]) => void }) {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [all, setAll] = useState(false);

  useEffect(() => {
    const f = farmer.trim(), p = phone.trim();
    if (f.length < 2 && p.length < 6) { setJobs(null); return; }
    let alive = true;
    const t = setTimeout(async () => {
      setLoading(true);
      try { const r = await api.jobs.history(f, p, excludeId); if (alive) setJobs(r); }
      catch { if (alive) setJobs(null); }
      finally { if (alive) setLoading(false); }
    }, 600); // รอให้พิมพ์เสร็จก่อนค่อยค้น
    return () => { alive = false; clearTimeout(t); };
  }, [farmer, phone, excludeId]);

  if (loading && !jobs) return <ActivityIndicator color={C.grn} style={{ marginBottom: 12 }} />;
  if (!jobs) return null;
  if (jobs.length === 0) return <T mut style={{ marginBottom: 12 }}>ลูกค้าใหม่ ยังไม่มีประวัติงาน</T>;

  const sprays = jobs.filter(j => j.service === 'spray' && j.status === 'done');
  const last = sprays[0];
  const rated = sprays.filter(j => j.result);
  const good = rated.filter(j => j.result!.rating === 'good').length;
  const shown = all ? jobs : jobs.slice(0, 4);

  return (
    <Card style={{ marginBottom: 12, borderColor: '#2f5a47' }}>
      <T b>ประวัติลูกค้า ({jobs.length} งาน)</T>
      <T mut>
        {last ? `ฉีดล่าสุด ${thDate(last.date)} (${daysAgo(last.date)} วันก่อน)` : 'ยังไม่เคยฉีดพ่น'}
        {rated.length ? ` · ได้ผลดี ${good}/${rated.length} ครั้ง` : ''}
      </T>

      {shown.map(j => (
        <View key={j.id} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: C.line, marginTop: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={14} b>{thDate(j.date)} · {SERVICES[j.service].name} {j.rai} ไร่</T>
            <T size={13} color={j.status === 'done' ? C.mut : C.org}>{j.status === 'done' ? baht(j.net) : 'ยังไม่บิน'}</T>
          </Row>
          {j.chems.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              {j.chems.map((c, i) => <Chip key={i} color={CHEM_TYPES[c.type].color} label={`${c.name || CHEM_TYPES[c.type].name}${c.dose ? ' · ' + c.dose : ''}`} />)}
            </View>
          )}
          {j.result && (
            <Row style={{ marginTop: 4, alignItems: 'flex-start' }}>
              <View style={{ backgroundColor: RATINGS[j.result.rating].color, borderRadius: 8, paddingHorizontal: 8 }}>
                <T b size={12} color={C.onGrn}>{RATINGS[j.result.rating].name}</T>
              </View>
              <T mut size={13} style={{ flex: 1 }}>{j.result.note}</T>
            </Row>
          )}
          {j.result && <Thumbs photos={j.result.photos} size={44} />}
          {j.service === 'spray' && j.chems.length > 0 && (
            <Btn small style={{ marginTop: 6, alignSelf: 'flex-start' }} title="ใช้ยาชุดนี้"
              onPress={() => onUseChems(j.chems.map(c => ({ ...c })))} />
          )}
        </View>
      ))}
      {jobs.length > 4 && <Btn small style={{ marginTop: 8 }} title={all ? 'ย่อ' : `ดูทั้งหมด ${jobs.length} งาน`} onPress={() => setAll(!all)} />}
    </Card>
  );
}
