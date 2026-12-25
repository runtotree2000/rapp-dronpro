import type { ChemType, Rating, ServiceKey } from './types';

// ค่าคงที่ฝั่งแอป (ตรงกับ Catalog ใน API)
export const SERVICES: Record<ServiceKey, { name: string; color: string }> = {
  spray: { name: 'ฉีดพ่น', color: '#34d27a' },
  fert: { name: 'หว่านปุ๋ย', color: '#ff9a3c' },
  seed: { name: 'หว่านข้าว', color: '#4ea6ff' },
};

export const CHEM_TYPES: Record<ChemType, { name: string; color: string }> = {
  herb: { name: 'ยาฆ่าหญ้า', color: '#f5c83b' },
  insect: { name: 'ยาฆ่าแมลง', color: '#ff5a5a' },
  fungi: { name: 'ยาป้องกันเชื้อรา/โรคพืช', color: '#b48cff' },
  hormone: { name: 'ฮอร์โมน/อาหารเสริมทางใบ', color: '#34d27a' },
  other: { name: 'อื่นๆ', color: '#94ab9f' },
};

export const RATINGS: Record<Rating, { name: string; color: string }> = {
  good: { name: 'ได้ผลดี', color: '#34d27a' },
  mid: { name: 'พอใช้', color: '#f5c83b' },
  bad: { name: 'ไม่ได้ผล', color: '#ff5a5a' },
};

export const ASSIST_CAT = 'ค่าจ้างผู้ช่วยนักบิน';
export const EXPENSE_CATS = [ASSIST_CAT, 'น้ำมันเครื่องปั่นไฟ/ค่าชาร์จ', 'ซ่อมบำรุง/อะไหล่', 'แบตเตอรี่', 'ค่าเดินทาง', 'อื่นๆ'];
export const EXPENSE_COLORS = ['#b48cff', '#ff9a3c', '#ff5a5a', '#f5c83b', '#4ea6ff', '#94ab9f'];

export const PAY_CREDIT = 'เครดิต (ค้างไว้)';
export const PAY_METHODS = ['เงินสด', 'โอน/พร้อมเพย์', PAY_CREDIT];

export const PREFLIGHT = ['เช็กพิกัดและทางเข้าแปลงแล้ว', 'แบตเตอรี่ชาร์จเต็ม', 'เตรียมสาร/ปุ๋ย/เมล็ดครบ', 'ลมไม่แรง ฝนไม่ตก', 'โทรนัดลูกค้าแล้ว'];

/** สีตามความแน่นของคิวในวันนั้น */
export const loadColor = (n: number) => (n >= 10 ? '#ff4d4d' : n >= 7 ? '#ff8a1f' : n >= 4 ? '#f5c83b' : '#22b35e');
