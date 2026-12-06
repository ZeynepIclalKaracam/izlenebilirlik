import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, Tabs, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ColorValue } from 'react-native';
import { useRepository } from '../../../data/RepositoryContext';
import { ProjectIdContext } from '../../../ui/ProjectContext';
import { colors } from '../../../ui/theme';

type IconName = keyof typeof Ionicons.glyphMap;
function icon(name: IconName) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };
}

export default function ProjectTabsLayout() {
  const repo = useRepository();
  const projectId = Number(useLocalSearchParams<{ projectId: string }>().projectId);
  const [name, setName] = useState('Proje');

  useEffect(() => {
    repo
      .getProject(projectId)
      .then((p) => p && setName(p.name))
      .catch(() => undefined); // başlık yüklenemezse varsayılan "Proje" kalır
  }, [repo, projectId]);

  return (
    <ProjectIdContext.Provider value={projectId}>
      <Stack.Screen options={{ title: name }} />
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
    </ProjectIdContext.Provider>
  );
}
