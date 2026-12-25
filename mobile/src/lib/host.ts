import Constants from 'expo-constants';
import { Platform } from 'react-native';

const LOOPBACK = ['', 'localhost', '127.0.0.1', '::1', '[::1]'];

/**
 * ที่อยู่ของเครื่องที่รัน dev server (เครื่องที่รัน Emulator/API ตอนพัฒนา)
 * - เว็บ: hostname ที่เปิดหน้าเว็บอยู่ เช่น 192.168.1.10 เมื่อเปิดจากเครื่องอื่นในวง LAN
 * - มือถือ (Expo Go / dev build): IP ของ Metro ที่ Expo ใส่ไว้ใน hostUri
 */
function devMachineHost(): string | null {
  if (Platform.OS === 'web') return typeof window !== 'undefined' ? window.location.hostname : null;
  const hostUri = Constants.expoConfig?.hostUri;
  return hostUri ? hostUri.split(':')[0] : null;
}

/**
 * ถ้าใน .env ตั้งเป็น localhost/127.0.0.1 (หรือเว้นว่าง) ให้แทนด้วยเครื่อง dev จริง
 * เครื่องอื่นหรือมือถือจึงต่อได้โดยไม่ต้องแก้ IP ใน .env
 * ถ้าตั้งเป็นโดเมน/IP จริง (เช่น API บน Cloud Run) จะใช้ตามที่ตั้งเลย
 */
export function resolveHost(configured: string | undefined): string {
  const h = (configured ?? '').trim();
  if (!LOOPBACK.includes(h.toLowerCase())) return h;
  return devMachineHost() || h || '127.0.0.1';
}

/**
 * ใช้กับ URL เต็ม เช่น http://localhost:5080 → http://192.168.1.10:5080
 * (ไม่ใช้ class URL เพราะ URL ของ React Native แก้ hostname ไม่ได้)
 */
export function resolveUrl(configured: string | undefined, fallback: string): string {
  const url = (configured || fallback).trim().replace(/\/$/, '');
  const m = url.match(/^(https?:\/\/)(\[[^\]]+\]|[^/:]+)(.*)$/i);
  if (!m) return url;
  const host = resolveHost(m[2]);
  return m[1] + (host.includes(':') && !host.startsWith('[') ? `[${host}]` : host) + m[3];
}
