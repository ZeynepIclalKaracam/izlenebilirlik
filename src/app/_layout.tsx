import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { RepositoryProvider } from '../data/RepositoryContext';
import { colors } from '../ui/theme';

export default function RootLayout() {
  return (
    <RepositoryProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Projeler' }} />
        <Stack.Screen name="project/[projectId]" options={{ title: 'Proje' }} />
        <Stack.Screen name="requirement-form" options={{ title: 'Gereksinim', presentation: 'modal' }} />
        <Stack.Screen name="test-form" options={{ title: 'Test Senaryosu', presentation: 'modal' }} />
        <Stack.Screen name="requirement-detail" options={{ title: 'Gereksinim Detayı' }} />
      </Stack>
    </RepositoryProvider>
  );
}
