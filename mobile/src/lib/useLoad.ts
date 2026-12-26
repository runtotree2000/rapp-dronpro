import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

/** โหลดข้อมูลจาก API ใหม่ทุกครั้งที่กลับมาที่หน้าจอ หรือเมื่อ deps เปลี่ยน */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    try {
      const d = await fn();
      if (my === seq.current) { setData(d); setError(null); }
    } catch (e) {
      if (my === seq.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (my === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // โหลดทันทีเมื่อเปิดหน้าหรือ deps เปลี่ยน (หลังล็อกอินบางครั้ง focus event ไม่มา หน้าจึงว่างจนกดรีเฟรช)
  useEffect(() => { reload(); }, [reload]);
  // โหลดใหม่ทุกครั้งที่กลับมาที่หน้านี้ (ข้ามครั้งแรก เพราะ useEffect ด้านบนโหลดไปแล้ว)
  const firstFocus = useRef(true);
  useFocusEffect(useCallback(() => {
    if (firstFocus.current) { firstFocus.current = false; return; }
    reload();
  }, [reload]));
  return { data, setData, error, loading, reload };
}
