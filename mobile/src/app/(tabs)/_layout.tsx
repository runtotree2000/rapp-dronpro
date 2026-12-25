import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ColorValue } from 'react-native';
import { Tabs } from 'expo-router/tabs';
import { C } from '@/components/ui';

type IconName = keyof typeof Ionicons.glyphMap;
const icon = (name: IconName) => ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={color as string} size={size} />;

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: '#0f201b' }, headerTintColor: C.ink,
      tabBarStyle: { backgroundColor: '#0f201b', borderTopColor: C.line },
      tabBarActiveTintColor: C.grn, tabBarInactiveTintColor: C.mut,
      sceneStyle: { backgroundColor: C.bg },
    }}>
      <Tabs.Screen name="index" options={{ title: 'คิวงาน', tabBarIcon: icon('list') }} />
      <Tabs.Screen name="calendar" options={{ title: 'ปฏิทิน', tabBarIcon: icon('calendar-outline') }} />
      <Tabs.Screen name="new" options={{ title: 'จดคิว', tabBarIcon: icon('add-circle') }}
        listeners={{ tabPress: e => { e.preventDefault(); router.push('/job/new'); } }} />
      <Tabs.Screen name="report" options={{ title: 'รายงาน', tabBarIcon: icon('bar-chart-outline') }} />
      <Tabs.Screen name="settings" options={{ title: 'ตั้งค่า', tabBarIcon: icon('settings-outline') }} />
    </Tabs>
  );
}
