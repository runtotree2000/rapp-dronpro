import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** มือถือ: ดาวน์โหลดลงแคชแล้วเปิดเมนูแชร์ของเครื่อง เช่น ส่งเข้า LINE */
export async function shareDownload(url: string, headers: Record<string, string>, filename: string, mimeType: string) {
  const dest = new File(Paths.cache, filename);
  const file = await File.downloadFileAsync(url, dest, { headers, idempotent: true });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
  return file.uri;
}
