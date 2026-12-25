import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { FieldMap } from '@/components/FieldMap';
import { Btn, C, Card, ErrorBox, Row, Screen, T } from '@/components/ui';
import { api } from '@/lib/api';
import { PREFLIGHT, SERVICES } from '@/lib/catalog';
import { navUrl, thDate } from '@/lib/thai';
import type { Job } from '@/lib/types';

/** ก่อนบิน: แผนที่แปลง นำทาง และเช็กลิสต์ความพร้อม */
export default function Preflight() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [job, setJob] = useState<Job | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { api.jobs.get(id).then(setJob).catch(e => setErr(e.message)); }, [id]);
  if (!job) return <Screen>{err ? <ErrorBox text={err} /> : <ActivityIndicator color={C.grn} style={{ marginTop: 40 }} />}</Screen>;

  const has = job.lat != null && job.lng != null;
  const toggle = async (i: number) => {
    const checks = job.checks.includes(i) ? job.checks.filter(x => x !== i) : [...job.checks, i];
    setJob({ ...job, checks });
    try { setJob(await api.jobs.checks(job.id, checks)); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };

  return (
    <Screen>
      {has ? (
        <FieldMap lat={job.lat} lng={job.lng} height={300} title={job.loc || job.farmer} />
      ) : <View style={{ margin: 12 }}><ErrorBox text="ยังไม่มีพิกัดแปลง กดแก้ไขคิวแล้วปักหมุดบนแผนที่" /></View>}

      <View style={{ padding: 12 }}>
        <T b size={20}>{job.time} · {job.farmer}</T>
        <T mut>{thDate(job.date)} · {SERVICES[job.service].name} {job.rai} ไร่ · {job.loc}</T>
        {has && <T mut style={{ marginTop: 2 }}>พิกัด {job.lat}, {job.lng}</T>}
        <Row style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {has && <Btn kind="primary" title="นำทางไปแปลง" onPress={() => Linking.openURL(navUrl(job.lat!, job.lng!))} />}
          {has && <Btn title="คัดลอกพิกัด" onPress={async () => { await Clipboard.setStringAsync(`${job.lat},${job.lng}`); Alert.alert('คัดลอกพิกัดแล้ว'); }} />}
          {!!job.phone && <Btn title={`โทร ${job.phone}`} onPress={() => Linking.openURL(`tel:${job.phone}`)} />}
        </Row>

        <Card style={{ marginTop: 14 }}>
          <T b style={{ marginBottom: 6 }}>เช็กลิสต์ก่อนบิน ({job.checks.length}/{PREFLIGHT.length})</T>
          {PREFLIGHT.map((c, i) => {
            const on = job.checks.includes(i);
            return (
              <Pressable key={i} onPress={() => toggle(i)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46 }}>
                <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: on ? C.grn : C.mut, backgroundColor: on ? C.grn : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {on && <T b color={C.onGrn} size={14}>✓</T>}
                </View>
                <T>{c}</T>
              </Pressable>
            );
          })}
          {job.checks.length === PREFLIGHT.length && <T color={C.grn} b style={{ marginTop: 6 }}>พร้อมบิน</T>}
        </Card>
        <ErrorBox text={err} />
      </View>
    </Screen>
  );
}
