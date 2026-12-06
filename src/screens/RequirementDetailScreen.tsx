import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRepository } from '../data/RepositoryContext';
import { requirementStatus } from '../domain/coverage';
import { PRIORITY_LABELS, STATUS_LABELS, TEST_STATUS_LABELS } from '../domain/labels';
import { Badge, Button, Card, EmptyState } from '../ui/components';
import { confirm, showError, useFocusData } from '../ui/hooks';
import { colors, requirementStatusColors, testStatusColors } from '../ui/theme';

export default function RequirementDetailScreen() {
  const repo = useRepository();
  const params = useLocalSearchParams<{ id: string; projectId: string }>();
  const id = Number(params.id);
  const projectId = Number(params.projectId);

  const { data } = useFocusData(useCallback(async () => {
    const [requirement, tests, links] = await Promise.all([
      repo.getRequirement(id),
      repo.listTestCases(projectId),
      repo.listLinks(projectId),
    ]);
    return { requirement, tests, linked: links.filter((l) => l.requirementId === id).map((l) => l.testCaseId) };
  }, [repo, id, projectId]));

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  // Ekrana her dönüşte veri tazelenir; kullanıcının henüz kaydetmediği seçim ezilmez.
  // (Yeni veri geldiğinde durumu çizim sırasında ayarlamak, React'in önerdiği efektsiz yöntemdir.)
  const [seenData, setSeenData] = useState(data);
  if (data !== seenData) {
    setSeenData(data);
    if (data && !dirty) setSelected(new Set(data.linked));
  }

  if (!data) return null;
  const { requirement, tests } = data;
  if (!requirement) return <EmptyState text="Gereksinim bulunamadı." />;

  const status = requirementStatus(tests.filter((t) => selected.has(t.id)));
  const sc = requirementStatusColors[status];

  const toggle = (tid: number) => {
    const next = new Set(selected);
    if (next.has(tid)) next.delete(tid);
    else next.add(tid);
    setSelected(next);
    setDirty(true);
  };

  const saveLinks = async () => {
    if (savingRef.current) return; // çift dokunuşta ikinci kayıt başlamaz
    savingRef.current = true;
    setSaving(true);
    try {
      await repo.setLinksForRequirement(id, [...selected]);
      setDirty(false);
    } catch {
      showError('Bağlantılar kaydedilemedi');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      const n = await repo.linkedTestCount(id);
      const msg = n > 0 ? `Bu gereksinime bağlı ${n} test var. Silinsin mi?` : `${requirement.code} silinecek.`;
      confirm('Gereksinim silinsin mi?', msg, async () => {
        try {
          await repo.deleteRequirement(id);
          router.back();
        } catch {
          showError('Gereksinim silinemedi');
        }
      });
    } catch {
      showError('Gereksinim silinemedi');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: requirement.code }} />
      <Card>
        <View style={styles.row}>
          <Text style={styles.code}>{requirement.code}</Text>
          <Text style={styles.muted}>Öncelik: {PRIORITY_LABELS[requirement.priority]}</Text>
          <View style={{ flex: 1 }} />
          <Badge label={STATUS_LABELS[status]} fg={sc.fg} bg={sc.bg} />
        </View>
        <Text style={styles.title}>{requirement.title}</Text>
        {requirement.description ? <Text style={styles.desc}>{requirement.description}</Text> : null}
        <View style={[styles.row, { marginTop: 12 }]}>
          <Button
            title="Düzenle"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/requirement-form', params: { projectId, id } })}
          />
          <Button title="Sil" variant="danger" style={{ flex: 1 }} onPress={remove} />
        </View>
      </Card>

      <Text style={styles.section}>Bu gereksinimi doğrulayan testler</Text>
      {tests.length === 0 ? <EmptyState text="Projede test senaryosu yok. Önce Testler sekmesinden ekleyin." /> : null}
      {tests.map((t) => {
        const on = selected.has(t.id);
        const tc = testStatusColors[t.status];
        return (
          <Pressable
            key={t.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => toggle(t.id)}
            style={[styles.testRow, on && styles.testRowOn]}
          >
            <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.primary : colors.muted} />
            <View style={{ flex: 1 }}>
              <Text style={styles.testCode}>{t.code}</Text>
              <Text style={styles.testTitle}>{t.title}</Text>
            </View>
            <Badge label={TEST_STATUS_LABELS[t.status]} fg={tc.fg} bg={tc.bg} />
          </Pressable>
        );
      })}
      {tests.length > 0 ? (
        <Button title={dirty ? 'Bağlantıları Kaydet' : 'Bağlantılar kayıtlı'} disabled={!dirty || saving} onPress={saveLinks} style={{ marginTop: 8 }} />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  code: { fontWeight: '800', fontSize: 16, color: colors.primary },
  muted: { color: colors.muted, fontSize: 13 },
  title: { marginTop: 8, fontSize: 16, color: colors.text, fontWeight: '600' },
  desc: { marginTop: 6, color: colors.muted },
  section: { marginTop: 12, marginBottom: 8, fontWeight: '700', color: colors.text },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  testRowOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  testCode: { fontWeight: '700', color: colors.text },
  testTitle: { color: colors.muted, fontSize: 13 },
});
