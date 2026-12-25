import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, getReactNativePersistence, initializeAuth, type Auth } from 'firebase/auth';
import { resolveHost } from './host';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const firstInit = getApps().length === 0;
export const app = firstInit ? initializeApp(config) : getApp();

// เก็บสถานะล็อกอินไว้ในเครื่อง เปิดแอปใหม่ไม่ต้องล็อกอินซ้ำ
export const auth: Auth = firstInit
  ? initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })
  : getAuth(app);


if (firstInit && process.env.EXPO_PUBLIC_USE_EMULATOR === '1') {
  const host = resolveHost(process.env.EXPO_PUBLIC_EMULATOR_HOST);
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
}
