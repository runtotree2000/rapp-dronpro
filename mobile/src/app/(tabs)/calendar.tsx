import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, C, ErrorBox, Row, Screen, T } from '@/components/ui';
import { api } from '@/lib/api';
import { loadColor } from '@/lib/catalog';
import { addMonths, parse, thMonth, today, WD } from '@/lib/thai';
import { useLoad } from '@/lib/useLoad';

export default function Calendar() {
  const [m, setM] = useState(today().slice(0, 7) + '-01');
  const { data, error } = useLoad(() => api.calendar.month(m.slice(0, 7)), [m]);
  const days = data ?? [];
  const lead = parse(m).getDay();
  const t = today();
  const jobs = days.reduce((a, d) => a + d.jobs, 0), rai = days.reduce((a, d) => a + d.rai, 0);

  return (
    <Screen>
      <View style={{ margin: 12, padding: 16, borderRadius: 24, backgroundColor: '#17392b', borderWidth: 1, borderColor: C.line }}>
        <T b size={30}>ปฏิทินงาน</T>
        <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
          <Btn small title="‹" onPress={() => setM(addMonths(m, -1))} />
          <T b size={17}>{thMonth(m)}</T>
          <Btn small title="›" onPress={() => setM(addMonths(m, 1))} />
        </Row>
        <T mut style={{ marginTop: 6 }}>{jobs} งาน · {rai.toLocaleString()} ไร่ทั้งเดือน</T>
      </View>
      <ErrorBox text={error} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 9 }}>
        {WD.map(w => <View key={w} style={{ width: '14.28%', alignItems: 'center', paddingVertical: 4 }}><T mut>{w}</T></View>)}
        {Array.from({ length: lead }).map((_, i) => <View key={'e' + i} style={{ width: '14.28%' }} />)}
        {days.map(d => (
          <View key={d.date} style={{ width: '14.28%', padding: 3 }}>
            <Pressable onPress={() => router.navigate({ pathname: '/', params: { date: d.date } })} accessibilityLabel={d.date}
              style={{ minHeight: 66, borderRadius: 12, borderWidth: 1, borderColor: d.date === t ? C.grn : C.line, backgroundColor: C.card, alignItems: 'center', paddingTop: 4 }}>
              <T b>{parse(d.date).getDate()}</T>
              {d.closed ? <T size={11} color={C.red}>ปิด</T> : d.jobs > 0 && <>
                <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: loadColor(d.jobs), alignItems: 'center', justifyContent: 'center' }}><T b size={11} color="#fff">{d.jobs}</T></View>
                <T mut size={10}>{d.rai} ไร่</T>
              </>}
            </Pressable>
          </View>
        ))}
      </View>
    </Screen>
  );
}
