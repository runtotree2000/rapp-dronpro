import { View } from 'react-native';
import { C, T } from './ui';

/**
 * แผนที่แปลง (เว็บ): react-native-maps ใช้บนเว็บไม่ได้ จึงฝังแผนที่ Google แบบดูอย่างเดียว
 * บนเว็บปักพิกัดด้วยปุ่ม "ใช้ตำแหน่งปัจจุบัน" หรือวางลิงก์ Google Maps แทนการแตะแผนที่
 */
export function FieldMap({ lat, lng, height }:
  { lat: number | null; lng: number | null; height: number; onPick?: (lat: number, lng: number) => void; title?: string }) {
  if (lat == null || lng == null) {
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card2, padding: 16 }}>
        <T mut style={{ textAlign: 'center' }}>บนเว็บปักพิกัดด้วยปุ่ม “ใช้ตำแหน่งปัจจุบัน” หรือวางลิงก์ Google Maps ด้านล่าง</T>
      </View>
    );
  }
  return (
    <iframe title="แผนที่แปลง" style={{ border: 0, width: '100%', height }} loading="lazy"
      src={`https://maps.google.com/maps?q=${lat},${lng}&t=k&z=16&output=embed`} />
  );
}
