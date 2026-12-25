import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Btn, C, ErrorBox, Field, Input, T } from '@/components/ui';
import { auth } from '@/lib/firebase';
import { resolveHost } from '@/lib/host';

const thaiAuthError = (code: string) => ({
  'auth/invalid-credential': 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  'auth/invalid-email': 'รูปแบบอีเมลไม่ถูกต้อง',
  'auth/email-already-in-use': 'อีเมลนี้มีบัญชีแล้ว',
  'auth/weak-password': 'รหัสผ่านต้องยาวอย่างน้อย 6 ตัว',
  'auth/network-request-failed': process.env.EXPO_PUBLIC_USE_EMULATOR === '1'
    ? `ติดต่อ Firebase Emulator ที่ ${resolveHost(process.env.EXPO_PUBLIC_EMULATOR_HOST)}:9099 ไม่ได้`
    : 'เชื่อมต่ออินเทอร์เน็ตไม่ได้',
} as Record<string, string>)[code] ?? `เข้าสู่ระบบไม่สำเร็จ (${code ?? 'unknown'})`;

export default function Login() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const go = async () => {
    setBusy(true); setErr(null);
    try {
      if (mode === 'in') await signInWithEmailAndPassword(auth, email.trim(), pw);
      else await createUserWithEmailAndPassword(auth, email.trim(), pw);
    } catch (e: any) { setErr(thaiAuthError(e?.code)); }
    finally { setBusy(false); }
  };
  const reset = async () => {
    if (!email.trim()) { setErr('ใส่อีเมลก่อน'); return; }
    try { await sendPasswordResetEmail(auth, email.trim()); setInfo('ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลแล้ว'); }
    catch (e: any) { setErr(thaiAuthError(e?.code)); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: 20 }}>
      <T color={C.grn} b>DronePro</T>
      <T b size={34} style={{ marginBottom: 4 }}>คิวงานโดรนเกษตร</T>
      <T mut style={{ marginBottom: 24 }}>จองคิว ปักพิกัดแปลง ออกใบเสร็จ และดูรายรับรายจ่าย</T>
      <Field label="อีเมล"><Input value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" /></Field>
      <Field label="รหัสผ่าน"><Input value={pw} onChangeText={setPw} secureTextEntry autoComplete="password" /></Field>
      <ErrorBox text={err} />
      {info && <T color={C.grn} style={{ marginBottom: 10 }}>{info}</T>}
      <Btn kind="primary" busy={busy} title={mode === 'in' ? 'เข้าสู่ระบบ' : 'สมัครใช้งาน'} onPress={go} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <Btn small style={{ flex: 1 }} title={mode === 'in' ? 'ยังไม่มีบัญชี? สมัคร' : 'มีบัญชีแล้ว? เข้าสู่ระบบ'} onPress={() => setMode(mode === 'in' ? 'up' : 'in')} />
        {mode === 'in' && <Btn small title="ลืมรหัสผ่าน" onPress={reset} />}
      </View>
    </KeyboardAvoidingView>
  );
}
