import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, Tabs, useLocalSearchParams } from 'expo-router';
import { colors } from '../../../ui/theme';

type IconName = keyof typeof Ionicons.glyphMap;
const icon =
  (name: IconName) =>
  ({ color, size }: { color: string; size: number }) => <Ionicons name={name} color={color} size={size} />;

export default function ProjectTabsLayout() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  return (
    <>
      <Stack.Screen options={{ title: name ?? 'Proje' }} />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Gereksinimler', tabBarIcon: icon('list') }} />
        <Tabs.Screen name="tests" options={{ title: 'Testler', tabBarIcon: icon('flask') }} />
        <Tabs.Screen name="matrix" options={{ title: 'Matris', tabBarIcon: icon('grid') }} />
        <Tabs.Screen name="report" options={{ title: 'Rapor', tabBarIcon: icon('pie-chart') }} />
      </Tabs>
    </>
  );
}
