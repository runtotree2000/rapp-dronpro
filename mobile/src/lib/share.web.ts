/** เว็บ: ดึงไฟล์พร้อม token แล้วสั่งดาวน์โหลดในเบราว์เซอร์ */
export async function shareDownload(url: string, headers: Record<string, string>, filename: string, _mimeType: string) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`ดาวน์โหลดไม่สำเร็จ (${res.status})`);
  const href = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = href; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10000);
  return href;
}
