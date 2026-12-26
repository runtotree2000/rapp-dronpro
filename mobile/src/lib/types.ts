// ตรงกับโมเดลใน API (.NET) — JSON เป็น camelCase

export type ServiceKey = 'spray' | 'fert' | 'seed';
export type ChemType = 'herb' | 'insect' | 'fungi' | 'hormone' | 'other';
export type Rating = 'good' | 'mid' | 'bad';
export type JobStatus = 'pending' | 'done' | 'cancel';

export interface Chem { type: ChemType; name: string; dose: string }

export interface ChemCharge { name: string; amount: number }

export interface SprayResult { rating: Rating; date: string; note: string; photos: string[] }

export interface Job {
  id: string;
  date: string; time: string;
  farmer: string; phone: string;
  loc: string; lat: number | null; lng: number | null;
  service: ServiceKey; rai: number; rate: number;
  assistant: string; assistPay: number;
  status: JobStatus; checks: number[]; note: string;
  chems: Chem[]; photos: string[]; result: SprayResult | null;
  chemItems: ChemCharge[]; discount: number; payMethod: string; payNote: string;
  paid: boolean; paidAt: string | null; receiptNo: string | null;
  /** gross = ค่าบริการ, chemFee = ค่ายา, total = gross + chemFee, net = total − discount */
  gross: number; chemFee: number; total: number; net: number;
}

export interface JobInput {
  date: string; time: string; farmer: string; phone: string;
  loc: string; lat: number | null; lng: number | null;
  service: ServiceKey; rai: number; rate?: number | null;
  assistant: string; assistPay?: number | null; note: string;
  chems: Chem[]; photos: string[];
}

export interface JobSaveResult { job: Job; warnings: string[] }

export interface Expense { id: string; date: string; cat: string; amount: number; note: string }

export interface Settings {
  bizName: string; bizPhone: string; bizAddr: string; taxId: string; promptPay: string;
  rates: Record<ServiceKey, number>; maxRai: number; assistRate: number;
  assistants: string[]; closedDays: string[]; receiptSeq: number;
}

export interface CalendarDay { date: string; jobs: number; rai: number; closed: boolean }

export interface Totals {
  jobs: number; rai: number; received: number; owed: number; discount: number;
  assistPay: number; otherExpense: number; expense: number; profit: number; chemFee: number;
}
export interface Report {
  period: 'week' | 'month' | 'year'; title: string; from: string; to: string; totals: Totals;
  buckets: { label: string; from: string; to: string; totals: Totals }[];
  byService: { key: ServiceKey; name: string; rai: number; amount: number }[];
  byChem: {
    key: ChemType; name: string; jobs: number; rai: number; amount: number;
    good: number; mid: number; bad: number; notRated: number; goodPercent: number | null;
    products: { name: string; jobs: number; rai: number; rated: number; good: number }[];
  }[];
  byCategory: { cat: string; amount: number }[];
  byAssistant: { name: string; jobs: number; rai: number; pay: number }[];
}
