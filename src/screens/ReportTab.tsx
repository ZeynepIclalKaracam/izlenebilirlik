import { useCallback } from 'react';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRepository } from '../data/RepositoryContext';
import { CoverageReport } from '../domain/coverage';
import { coverageToCsv } from '../domain/csv';
import { PRIORITY_LABELS } from '../domain/labels';
import { Button, Card } from '../ui/components';
import { showError, useFocusData } from '../ui/hooks';
import { useProjectId } from '../ui/ProjectContext';
import { colors } from '../ui/theme';

const FILE_NAME = 'izlenebilirlik-raporu.csv';

async function exportCsv(report: CoverageReport) {
  const csv = '﻿' + coverageToCsv(report); // BOM: Excel'de Türkçe karakterler doğru görünsün
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = FILE_NAME;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  if (!(await Sharing.isAvailableAsync())) {
    showError('Paylaşım bu cihazda desteklenmiyor');
    return;
  }
  const file = new File(Paths.cache, FILE_NAME);
  if (file.exists) file.delete();
  file.create();
  file.write(csv);
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'İzlenebilirlik raporunu paylaş' });
}

export default function ReportTab() {
  const repo = useRepository();
  const projectId = useProjectId();
  const { data: report } = useFocusData(useCallback(() => repo.getCoverage(projectId), [repo, projectId]));
  if (!report) return null;

  const uncovered = report.items.filter((i) => i.status === 'UNCOVERED');
  const failing = report.items.filter((i) => i.status === 'FAILING');

  const onExport = async () => {
    try {
      await exportCsv(report);
    } catch {
      showError('CSV dosyası oluşturulamadı');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.grid}>
        <Metric label="Kapsam" value={`%${report.coveragePct}`} sub={`${report.covered}/${report.total} gereksinim testli`} color={colors.primary} />
        <Metric label="Başarı" value={`%${report.passPct}`} sub={`${report.passing}/${report.total} gereksinim geçti`} color={colors.success} />
      </View>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${report.coveragePct}%` }]} />
      </View>

      <Section title={`Kapsanmayan gereksinimler (${uncovered.length})`} color={colors.warning} empty="Tüm gereksinimler en az bir testle kapsanıyor.">
        {uncovered.map((i) => (
          <Text key={i.requirement.id} style={styles.item}>
            <Text style={styles.itemCode}>{i.requirement.code}</Text> · {i.requirement.title} ({PRIORITY_LABELS[i.requirement.priority]})
          </Text>
        ))}
      </Section>

      <Section title={`Başarısız gereksinimler (${failing.length})`} color={colors.danger} empty="Başarısız test yok.">
        {failing.map((i) => (
          <Text key={i.requirement.id} style={styles.item}>
            <Text style={styles.itemCode}>{i.requirement.code}</Text> · kalan: {i.tests.filter((t) => t.status === 'FAILED').map((t) => t.code).join(', ')}
          </Text>
        ))}
      </Section>

      <Button title="CSV Olarak Dışa Aktar" onPress={onExport} style={{ marginTop: 8 }} />
    </ScrollView>
  );
}

function Metric({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <Card style={{ flex: 1 }}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      <Text style={styles.metricSub}>{sub}</Text>
    </Card>
  );
}

function Section({ title, color, empty, children }: { title: string; color: string; empty: string; children: React.ReactNode[] }) {
  return (
    <Card>
      <Text style={[styles.sectionTitle, { color }]}>{title}</Text>
      {children.length ? children : <Text style={styles.empty}>{empty}</Text>}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  grid: { flexDirection: 'row', gap: 10 },
  metricLabel: { color: colors.muted, fontWeight: '600' },
  metricValue: { fontSize: 34, fontWeight: '800', marginVertical: 2 },
  metricSub: { color: colors.muted, fontSize: 12 },
  bar: { height: 10, borderRadius: 5, backgroundColor: colors.border, overflow: 'hidden', marginBottom: 12 },
  barFill: { height: 10, backgroundColor: colors.primary },
  sectionTitle: { fontWeight: '700', marginBottom: 8 },
  item: { color: colors.text, marginBottom: 4 },
  itemCode: { fontWeight: '700' },
  empty: { color: colors.muted },
});
