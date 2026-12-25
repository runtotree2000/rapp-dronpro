import { useEffect, useRef } from 'react';
import MapView, { Marker, type Region } from 'react-native-maps';

const TH_CENTER: Region = { latitude: 15.87, longitude: 100.99, latitudeDelta: 8, longitudeDelta: 8 };

/** แผนที่แปลง (มือถือ): แตะเพื่อปักหมุด ลากหมุดเพื่อปรับ — บนเว็บใช้ FieldMap.web.tsx */
export function FieldMap({ lat, lng, height, onPick, title }:
  { lat: number | null; lng: number | null; height: number; onPick?: (lat: number, lng: number) => void; title?: string }) {
  const map = useRef<MapView>(null);
  const has = lat != null && lng != null;

  useEffect(() => {
    if (has) map.current?.animateToRegion({ latitude: lat!, longitude: lng!, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 400);
  }, [lat, lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MapView ref={map} style={{ height }} mapType="hybrid"
      initialRegion={has ? { latitude: lat!, longitude: lng!, latitudeDelta: 0.01, longitudeDelta: 0.01 } : TH_CENTER}
      onPress={onPick ? e => onPick(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude) : undefined}>
      {has && <Marker draggable={!!onPick} title={title} coordinate={{ latitude: lat!, longitude: lng! }}
        onDragEnd={e => onPick?.(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude)} />}
    </MapView>
  );
}
