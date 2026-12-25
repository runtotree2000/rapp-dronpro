import type { AlertButton } from 'react-native';

/**
 * Alert ของ react-native-web ไม่แสดงอะไรเลย จึงใช้ window.alert / window.confirm แทน
 * - ไม่มีปุ่มหรือมีปุ่มเดียว: แสดงข้อความ แล้วเรียก onPress ของปุ่มนั้น
 * - มีหลายปุ่ม: ถามยืนยัน ถ้ากด OK จะเรียกปุ่มสุดท้ายที่ไม่ใช่ "cancel"
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    const text = message ? `${title}\n\n${message}` : title;
    const actions = (buttons ?? []).filter(b => b.style !== 'cancel' && b.onPress);
    if (!buttons || buttons.length <= 1) {
      window.alert(text);
      buttons?.[0]?.onPress?.();
      return;
    }
    const main = actions[actions.length - 1];
    if (window.confirm(main?.text ? `${text}\n\nกด OK เพื่อ "${main.text}"` : text)) main?.onPress?.();
  },
};
