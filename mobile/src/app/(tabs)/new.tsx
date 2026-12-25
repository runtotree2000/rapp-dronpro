import { Redirect } from 'expo-router';

// แท็บ "จดคิว" เปิดฟอร์มเป็น modal แทน (ดู listeners ใน _layout) — ไฟล์นี้กันกรณีเปิดผ่านลิงก์ตรง
export default function NewTab() {
  return <Redirect href="/job/new" />;
}
