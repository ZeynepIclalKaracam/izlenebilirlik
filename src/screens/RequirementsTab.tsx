import { useCallback } from 'react';
import { router } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRepository } from '../data/RepositoryContext';
import { PRIORITY_LABELS, STATUS_LABELS } from '../domain/labels';
import { Badge, Card, EmptyState, Fab } from '../ui/components';
import { useFocusData } from '../ui/hooks';
import { useProjectId } from '../ui/ProjectContext';
import { colors, requirementStatusColors } from '../ui/theme';

export default function RequirementsTab() {
  const repo = useRepository();
  const projectId = useProjectId();
  const { data } = useFocusData(useCallback(() => repo.getCoverage(projectId), [repo, projectId]));

  return (
    <View style={styles.container}>
      <FlatList
        contentContainerStyle={styles.list}
        data={data?.items ?? []}
        keyExtractor={(i) => String(i.requirement.id)}
        ListEmptyComponent={data ? <EmptyState text="Henüz gereksinim yok. + ile ekleyin." /> : undefined}
        renderItem={({ item }) => {
          const c = requirementStatusColors[item.status];
          return (
            <Card
              onPress={() =>
                router.push({ pathname: '/requirement-detail', params: { id: item.requirement.id, projectId } })
              }
            >
              <View style={styles.row}>
                <Text style={styles.code}>{item.requirement.code}</Text>
                <Text style={styles.priority}>{PRIORITY_LABELS[item.requirement.priority]}</Text>
                <View style={{ flex: 1 }} />
                <Badge label={STATUS_LABELS[item.status]} fg={c.fg} bg={c.bg} />
              </View>
              <Text style={styles.title}>{item.requirement.title}</Text>
              <Text style={styles.meta}>
                {item.tests.length ? `Bağlı testler: ${item.tests.map((t) => t.code).join(', ')}` : 'Bağlı test yok'}
              </Text>
            </Card>
          );
        }}
      />
      <Fab label="Gereksinim ekle" onPress={() => router.push({ pathname: '/requirement-form', params: { projectId } })} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  list: { padding: 16, paddingBottom: 96 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code: { fontWeight: '800', color: colors.primary },
  priority: { fontSize: 12, color: colors.muted, borderWidth: 1, borderColor: colors.border, borderRadius: 6, paddingHorizontal: 6 },
  title: { marginTop: 6, fontSize: 15, color: colors.text },
  meta: { marginTop: 6, fontSize: 12, color: colors.muted },
});
