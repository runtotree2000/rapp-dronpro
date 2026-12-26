import { auth } from './firebase';
import { resolveUrl } from './host';
import { shareDownload } from './share';
import type { CalendarDay, ChemCharge, Expense, Job, JobInput, JobSaveResult, Report, Settings } from './types';

const BASE = resolveUrl(process.env.EXPO_PUBLIC_API_URL, 'http://localhost:5080');

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function authHeader(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  try {
    res = await fetch(BASE + path, {
      method,
      // FormData: ปล่อยให้ fetch ใส่ Content-Type (multipart + boundary) เอง
      headers: { ...(await authHeader()), ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}) },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(`ติดต่อเซิร์ฟเวอร์ไม่ได้ (${BASE}) ตรวจสอบอินเทอร์เน็ต หรือรอเซิร์ฟเวอร์ตื่นประมาณ 1 นาทีแล้วลองใหม่`, 0);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? safeJson(text) : undefined;
  if (!res.ok) {
    const msg = (data && (data.title || firstError(data.errors))) || `เกิดข้อผิดพลาด (${res.status})`;
    throw new ApiError(msg, res.status);
  }
  return (data ?? text) as T;
}

const safeJson = (t: string) => { try { return JSON.parse(t); } catch { return undefined; } };
const firstError = (errors?: Record<string, string[]>) => (errors ? Object.values(errors)[0]?.[0] : undefined);

/** ดาวน์โหลดไฟล์จาก API (PDF/PNG) แล้วเปิดเมนูแชร์ (มือถือ) หรือดาวน์โหลด (เว็บ) */
async function downloadAndShare(path: string, filename: string, mimeType: string) {
  return shareDownload(BASE + path, await authHeader(), filename, mimeType);
}

const q = (o: Record<string, string | undefined>) =>
  '?' + Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join('&');

/** รูปที่เก็บผ่าน API เป็น path (/api/photos/...) — แปลงเป็น URL เต็มก่อนแสดง; URL เต็มเดิม (เช่น Storage) ใช้ได้ตามเดิม */
export const photoUrl = (p: string) => (p.startsWith('/') ? BASE + p : p);

export const api = {
  photos: {
    upload: (form: FormData) => request<{ path: string }>('POST', '/api/photos', form),
  },
  jobs: {
    list: (from: string, to = from) => request<Job[]>('GET', '/api/jobs' + q({ from, to })),
    get: (id: string) => request<Job>('GET', `/api/jobs/${id}`),
    create: (input: JobInput) => request<JobSaveResult>('POST', '/api/jobs', input),
    update: (id: string, input: JobInput) => request<JobSaveResult>('PUT', `/api/jobs/${id}`, input),
    remove: (id: string) => request<void>('DELETE', `/api/jobs/${id}`),
    checks: (id: string, checks: number[]) => request<Job>('PUT', `/api/jobs/${id}/checks`, { checks }),
    complete: (id: string) => request<Job>('POST', `/api/jobs/${id}/complete`),
    cancel: (id: string) => request<Job>('POST', `/api/jobs/${id}/cancel`),
    reopen: (id: string) => request<Job>('POST', `/api/jobs/${id}/reopen`),
    pay: (id: string, p: { discountType: 'baht' | 'pct'; discountValue: number; method: string; note: string; chemItems: ChemCharge[] }) =>
      request<Job>('POST', `/api/jobs/${id}/payment`, p),
    undoPay: (id: string) => request<Job>('DELETE', `/api/jobs/${id}/payment`),
    result: (id: string, r: { rating: string; date: string; note: string; photos: string[] }) =>
      request<Job>('PUT', `/api/jobs/${id}/result`, r),
    receiptText: (id: string) => request<string>('GET', `/api/jobs/${id}/receipt?format=text`),
    shareReceipt: (job: Job, format: 'pdf' | 'png') =>
      downloadAndShare(`/api/jobs/${job.id}/receipt?format=${format}`, `ใบเสร็จ-${job.receiptNo ?? job.id}.${format}`,
        format === 'pdf' ? 'application/pdf' : 'image/png'),
    chemNames: () => request<string[]>('GET', '/api/jobs/chem-names'),
    history: (farmer: string, phone: string, excludeId?: string) =>
      request<Job[]>('GET', '/api/jobs/history' + q({ farmer: farmer || undefined, phone: phone || undefined, excludeId })),
  },
  calendar: {
    month: (month: string) => request<CalendarDay[]>('GET', `/api/calendar/${month}`),
    close: (date: string) => request<string[]>('PUT', `/api/calendar/closed/${date}`),
    open: (date: string) => request<string[]>('DELETE', `/api/calendar/closed/${date}`),
  },
  expenses: {
    list: (from: string, to: string) => request<Expense[]>('GET', '/api/expenses' + q({ from, to })),
    create: (e: Omit<Expense, 'id'>) => request<Expense>('POST', '/api/expenses', e),
    remove: (id: string) => request<void>('DELETE', `/api/expenses/${id}`),
  },
  settings: {
    get: () => request<Settings>('GET', '/api/settings'),
    put: (s: Omit<Settings, 'closedDays' | 'receiptSeq'>) => request<Settings>('PUT', '/api/settings', s),
  },
  reports: {
    get: (period: string, date: string) => request<Report>('GET', '/api/reports' + q({ period, date })),
    sharePdf: (period: string, date: string, title: string) =>
      downloadAndShare('/api/reports/pdf' + q({ period, date }), `รายงาน ${title}.pdf`, 'application/pdf'),
  },
};
