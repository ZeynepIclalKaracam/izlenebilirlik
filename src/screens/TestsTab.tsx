import { useCallback } from 'react';
import { router } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRepository } from '../data/RepositoryContext';
import { TEST_STATUS_LABELS } from '../domain/labels';
import { TestStatus } from '../domain/types';
import { Badge, Button, Card, EmptyState, Fab } from '../ui/components';
import { showError, useFocusData } from '../ui/hooks';
import { useProjectId } from '../ui/ProjectContext';
import { colors, testStatusColors } from '../ui/theme';

export default function TestsTab() {
  const repo = useRepository();
  const projectId = useProjectId();
  const { data: tests, reload } = useFocusData(useCallback(() => repo.listTestCases(projectId), [repo, projectId]));

  const setStatus = async (id: number, status: TestStatus) => {
    try {
      await repo.setTestStatus(id, status);
      reload();
    } catch {
      showError('Test sonucu kaydedilemedi');
    }
  };

  return (
    <View style={styles.container}>
      <FlatList
        contentContainerStyle={styles.list}
        data={tests ?? []}
        keyExtractor={(t) => String(t.id)}
        ListEmptyComponent={tests ? <EmptyState text="Henüz test senaryosu yok. + ile ekleyin." /> : undefined}
        renderItem={({ item }) => {
          const c = testStatusColors[item.status];
          return (
            <Card onPress={() => router.push({ pathname: '/test-form', params: { projectId, id: item.id } })}>
              <View style={styles.row}>
                <Text style={styles.code}>{item.code}</Text>
                <View style={{ flex: 1 }} />
                <Badge label={TEST_STATUS_LABELS[item.status]} fg={c.fg} bg={c.bg} />
              </View>
              <Text style={styles.title}>{item.title}</Text>
              {item.lastRunAt ? (
                <Text style={styles.meta}>Son çalıştırma: {new Date(item.lastRunAt).toLocaleString('tr-TR')}</Text>
              ) : undefined}
              <View style={[styles.row, { marginTop: 10 }]}>
                <Button title="✓ Geçti" variant="secondary" style={styles.flex} onPress={() => setStatus(item.id, 'PASSED')} />
                <Button title="✗ Kaldı" variant="danger" style={styles.flex} onPress={() => setStatus(item.id, 'FAILED')} />
                <Button title="Sıfırla" variant="secondary" style={styles.flex} onPress={() => setStatus(item.id, 'NOT_RUN')} />
              </View>
            </Card>
          );
        }}
      />
      <Fab label="Test ekle" onPress={() => router.push({ pathname: '/test-form', params: { projectId } })} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  list: { padding: 16, paddingBottom: 96 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, paddingVertical: 8 },
  code: { fontWeight: '800', color: colors.primary },
  title: { marginTop: 6, fontSize: 15, color: colors.text },
  meta: { marginTop: 4, fontSize: 12, color: colors.muted },
});
