// วันที่และตัวเลขแบบไทย (พ.ศ.) — วันที่ในระบบเป็นสตริง yyyy-MM-dd ตามเวลาท้องถิ่นเสมอ

export const WD = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
export const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export const MON_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const today = () => ymd(new Date());
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const addMonths = (s: string, n: number) => { const d = parse(s); return ymd(new Date(d.getFullYear(), d.getMonth() + n, 1)); };
export const be = (y: number) => y + 543;

export const thDate = (s: string) => { const d = parse(s); return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]} ${be(d.getFullYear())}`; };
export const thMonth = (s: string) => { const d = parse(s); return `${MON_FULL[d.getMonth()]} ${be(d.getFullYear())}`; };

export const money = (n: number) => Math.round(n).toLocaleString('th-TH');
export const baht = (n: number) => (n < 0 ? '−' : '') + '฿' + Math.abs(Math.round(n)).toLocaleString('th-TH');

/** อ่านพิกัดจาก "lat,lng" หรือลิงก์ Google Maps (@lat,lng / q=lat,lng) */
export function parseLatLng(text: string): { lat: number; lng: number } | null {
  const m = String(text || '').match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  if (!m) return null;
  const lat = +m[1], lng = +m[2];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export const navUrl = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
