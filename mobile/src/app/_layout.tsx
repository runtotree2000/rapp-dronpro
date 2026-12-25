import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { C } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: '#0f201b', border: C.line, primary: C.grn, text: C.ink } };

function RootStack() {
  const { user, ready } = useAuth();
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center' }}><ActivityIndicator color={C.grn} /></View>;
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: '#0f201b' }, headerTintColor: C.ink, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="job/[id]" options={{ title: 'คิวงาน', presentation: 'modal' }} />
        <Stack.Screen name="preflight/[id]" options={{ title: 'ก่อนบิน · แผนที่' }} />
      </Stack.Protected>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function Layout() {
  return (
    <ThemeProvider value={theme}>
      <AuthProvider>
        <StatusBar style="light" />
        <RootStack />
      </AuthProvider>
    </ThemeProvider>
  );
}
