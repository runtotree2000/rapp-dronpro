import { useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { photoUrl } from '@/lib/api';
import { pickAndUpload } from '@/lib/upload';
import { C, T } from './ui';

/** แสดงรูปย่อ + เพิ่มรูป (ถ่าย/เลือก) อัปโหลดผ่าน API (เก็บใน Firestore) แล้วเก็บ path ของรูป */
export function PhotoPicker({ photos, onChange, folder, max = 3 }:
  { photos: string[]; onChange: (p: string[]) => void; folder: 'chems' | 'results'; max?: number }) {
  const [busy, setBusy] = useState(false);

  const add = () => Alert.alert('เพิ่มรูป', undefined, [
    { text: 'ถ่ายรูป', onPress: () => run('camera') },
    { text: 'เลือกจากคลังภาพ', onPress: () => run('library') },
    { text: 'ยกเลิก', style: 'cancel' },
  ]);
  const run = async (src: 'camera' | 'library') => {
    setBusy(true);
    try { const url = await pickAndUpload(folder, src); if (url) onChange([...photos, url]); }
    catch (e) { Alert.alert('อัปโหลดรูปไม่สำเร็จ', e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {photos.map((p, i) => (
        <View key={p}>
          <Thumb uri={p} />
          <Pressable accessibilityLabel="ลบรูป" onPress={() => onChange(photos.filter((_, k) => k !== i))}
            style={{ position: 'absolute', top: 2, right: 2, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,.7)', alignItems: 'center', justifyContent: 'center' }}>
            <T color="#fff" b>×</T>
          </Pressable>
        </View>
      ))}
      {photos.length < max && (
        <Pressable onPress={add} disabled={busy} accessibilityRole="button"
          style={{ width: 76, height: 76, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
          {busy ? <ActivityIndicator color={C.grn} /> : <T mut style={{ textAlign: 'center' }}>{`+ เพิ่มรูป\n${photos.length}/${max}`}</T>}
        </Pressable>
      )}
    </View>
  );
}

/** รูปย่อ กดแล้วดูเต็มจอ */
export function Thumb({ uri: raw, size = 76 }: { uri: string; size?: number }) {
  const [open, setOpen] = useState(false);
  const uri = photoUrl(raw);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityLabel="ดูรูปขยาย">
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 12, backgroundColor: C.card2 }} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.93)', alignItems: 'center', justifyContent: 'center' }} onPress={() => setOpen(false)}>
          <Image source={{ uri }} style={{ width: '94%', height: '80%' }} resizeMode="contain" />
        </Pressable>
      </Modal>
    </>
  );
}

export function Thumbs({ photos, size = 56 }: { photos: string[]; size?: number }) {
  if (!photos.length) return null;
  return <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>{photos.map(p => <Thumb key={p} uri={p} size={size} />)}</View>;
}
