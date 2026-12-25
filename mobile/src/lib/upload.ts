import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { api } from './api';

/**
 * เลือกรูป (คลังภาพหรือกล้อง) → ย่อเป็น JPEG ไม่เกินราว 300 KB → อัปโหลดเข้า API (เก็บใน Firestore)
 * คืนค่าเป็น path ของรูป เช่น /api/photos/{uid}/{id} ซึ่งเก็บลงใน job
 * (ไม่ใช้ Firebase Storage เพราะ Spark plan ที่ไม่ผูกบัตรใช้ Storage ไม่ได้)
 */
export async function pickAndUpload(folder: 'chems' | 'results', source: 'library' | 'camera'): Promise<string | null> {
  const perm = source === 'camera'
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('ไม่ได้รับสิทธิ์เข้าถึงรูปภาพ');

  const res = source === 'camera'
    ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
  if (res.canceled || !res.assets[0]) return null;

  const asset = res.assets[0];
  // ลองย่อทีละขั้นจนไฟล์เล็กพอ (เอกสาร Firestore จำกัด 1 MiB, API รับไม่เกิน 700 KB)
  const steps = [{ width: 1280, compress: 0.65 }, { width: 1024, compress: 0.55 }, { width: 800, compress: 0.5 }];
  let out: { uri: string; size: number } | null = null;
  for (const st of steps) {
    const ctx = ImageManipulator.manipulate(asset.uri);
    if (asset.width > st.width) ctx.resize({ width: st.width });
    const saved = await (await ctx.renderAsync()).saveAsync({ compress: st.compress, format: SaveFormat.JPEG });
    const size = await fileSize(saved.uri);
    out = { uri: saved.uri, size };
    if (size <= 300 * 1024) break;
  }
  if (!out || out.size > 700 * 1024) throw new Error('รูปใหญ่เกินไป ลองรูปอื่น');

  const form = new FormData();
  form.append('folder', folder);
  if (Platform.OS === 'web') {
    form.append('file', await (await fetch(out.uri)).blob(), 'photo.jpg');
  } else {
    // React Native ส่งไฟล์ใน FormData ด้วย { uri, name, type }
    form.append('file', { uri: out.uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  }
  const r = await api.photos.upload(form);
  return r.path;
}

async function fileSize(uri: string): Promise<number> {
  try { return (await (await fetch(uri)).blob()).size; } catch { return 0; }
}
