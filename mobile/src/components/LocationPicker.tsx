import * as Location from 'expo-location';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { parseLatLng } from '@/lib/thai';
import { FieldMap } from './FieldMap';
import { Btn, C, Input, Row, T } from './ui';

/** ปักพิกัดแปลง: แตะ/ลากหมุดบนแผนที่ ใช้ GPS ปัจจุบัน หรือวางลิงก์ Google Maps */
export function LocationPicker({ lat, lng, onChange }: { lat: number | null; lng: number | null; onChange: (lat: number | null, lng: number | null) => void }) {
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const has = lat != null && lng != null;

  const set = (la: number, ln: number) => { const r = (v: number) => Math.round(v * 1e6) / 1e6; onChange(r(la), r(ln)); };

  const useGps = async () => {
    setBusy(true);
    try {
      const p = await Location.requestForegroundPermissionsAsync();
      if (!p.granted) { Alert.alert('ไม่ได้รับสิทธิ์ตำแหน่ง', 'เปิดสิทธิ์ตำแหน่งในการตั้งค่าเครื่อง'); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      set(pos.coords.latitude, pos.coords.longitude);
    } catch { Alert.alert('หาตำแหน่งไม่ได้', 'ลองออกไปที่โล่งแล้วลองใหม่'); }
    finally { setBusy(false); }
  };

  const applyPaste = (text: string) => {
    setPaste(text);
    const ll = parseLatLng(text);
    if (ll) set(ll.lat, ll.lng);
  };

  return (
    <View>
      <View style={{ height: 220, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
        <FieldMap lat={lat} lng={lng} height={220} onPick={set} />
      </View>
      <T mut size={12} style={{ marginTop: 4 }}>{has ? `พิกัด ${lat}, ${lng}${Platform.OS === 'web' ? '' : ' · ลากหมุดเพื่อปรับ'}` : (Platform.OS === 'web' ? 'ยังไม่มีพิกัด' : 'แตะบนแผนที่เพื่อปักหมุดแปลง')}</T>
      <Row style={{ marginTop: 8 }}>
        <Btn small title="ใช้ตำแหน่งปัจจุบัน" busy={busy} onPress={useGps} />
        {has && <Btn small kind="danger" title="ล้างพิกัด" onPress={() => { onChange(null, null); setPaste(''); }} />}
      </Row>
      <Input style={{ marginTop: 8 }} value={paste} onChangeText={applyPaste} placeholder="หรือวางลิงก์ Google Maps / 16.4321, 102.8236" autoCapitalize="none" />
      {paste.length > 0 && !parseLatLng(paste) && <T size={12} color={C.org}>ยังอ่านพิกัดไม่ได้ ลิงก์ย่อ maps.app.goo.gl ให้เปิดลิงก์แล้วคัดลอกตัวเลขพิกัดมาแทน</T>}
    </View>
  );
}
