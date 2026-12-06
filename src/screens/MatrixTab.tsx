import { useCallback } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRepository } from '../data/RepositoryContext';
import { buildCoverage } from '../domain/coverage';
import { STATUS_LABELS, TEST_STATUS_LABELS } from '../domain/labels';
import { TestStatus } from '../domain/types';
import { Badge, EmptyState } from '../ui/components';
import { useFocusData } from '../ui/hooks';
import { useProjectId } from '../ui/ProjectContext';
import { colors, requirementStatusColors, testStatusColors } from '../ui/theme';

const CELL = 52;
const FIRST = 76;

/** İzlenebilirlik matrisi: satırlar gereksinim, sütunlar test; dolu hücre bağlantıyı ve testin sonucunu gösterir. */
export default function MatrixTab() {
  const repo = useRepository();
  const projectId = useProjectId();
  const { data } = useFocusData(useCallback(async () => {
    const [reqs, tests, links] = await Promise.all([
      repo.listRequirements(projectId),
      repo.listTestCases(projectId),
      repo.listLinks(projectId),
    ]);
    return { report: buildCoverage(reqs, tests, links), tests, linkSet: new Set(links.map((l) => `${l.requirementId}:${l.testCaseId}`)) };
  }, [repo, projectId]));

  if (!data) return null;
  const { report, tests, linkSet } = data;
  if (report.total === 0) return <EmptyState text="Matris için önce gereksinim ekleyin." />;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <ScrollView horizontal>
        <View>
          <View style={styles.row}>
            <View style={[styles.head, { width: FIRST }]}>
              <Text style={styles.headText}>Gereksinim</Text>
            </View>
            {tests.map((t) => (
              <View key={t.id} style={[styles.head, { width: CELL }]}>
                <Text style={styles.headText}>{t.code}</Text>
              </View>
            ))}
            <View style={[styles.head, { width: 112 }]}>
              <Text style={styles.headText}>Durum</Text>
            </View>
          </View>
          {report.items.map((item) => {
            const sc = requirementStatusColors[item.status];
            return (
              <View key={item.requirement.id} style={styles.row}>
                <View style={[styles.cell, { width: FIRST, alignItems: 'flex-start' }]}>
                  <Text style={styles.reqCode}>{item.requirement.code}</Text>
                </View>
                {tests.map((t) => {
                  const linked = linkSet.has(`${item.requirement.id}:${t.id}`);
                  return (
                    <View
                      key={t.id}
                      style={[styles.cell, { width: CELL }]}
                      accessibilityLabel={linked ? `${item.requirement.code} - ${t.code}: ${TEST_STATUS_LABELS[t.status]}` : undefined}
                    >
                      {linked ? <Dot status={t.status} /> : null}
                    </View>
                  );
                })}
                <View style={[styles.cell, { width: 112 }]}>
                  <Badge label={STATUS_LABELS[item.status]} fg={sc.fg} bg={sc.bg} />
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.legend}>
        {(['PASSED', 'FAILED', 'NOT_RUN'] as TestStatus[]).map((s) => (
          <View key={s} style={styles.legendItem}>
            <Dot status={s} />
            <Text style={styles.legendText}>{TEST_STATUS_LABELS[s]}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.hint}>Dolu hücre: gereksinim o testle doğrulanıyor. Boş satır: kapsanmamış gereksinim.</Text>
    </ScrollView>
  );
}

function Dot({ status }: { status: TestStatus }) {
  return <View style={[styles.dot, { backgroundColor: testStatusColors[status].fg }]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  head: { height: 40, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.primarySoft, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  headText: { fontSize: 11, fontWeight: '700', color: colors.primary },
  cell: { height: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6, backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  reqCode: { fontWeight: '700', color: colors.text },
  dot: { width: 14, height: 14, borderRadius: 7 },
  legend: { flexDirection: 'row', gap: 16, marginTop: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { color: colors.muted, fontSize: 13 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 10 },
});
