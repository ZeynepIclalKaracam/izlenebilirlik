import { CoverageReport } from './coverage';
import { PRIORITY_LABELS, STATUS_LABELS } from './labels';

const HEADER = ['Gereksinim Kodu', 'Başlık', 'Öncelik', 'Durum', 'Bağlı Testler'];

/** RFC 4180: virgül, tırnak veya satır sonu içeren alan tırnaklanır, içteki tırnak ikilenir. */
function field(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function coverageToCsv(report: CoverageReport): string {
  const rows = report.items.map((i) => [
    i.requirement.code,
    i.requirement.title,
    PRIORITY_LABELS[i.requirement.priority],
    STATUS_LABELS[i.status],
    i.tests.map((t) => t.code).join(';'),
  ]);
  return [HEADER, ...rows].map((r) => r.map(field).join(',')).join('\r\n');
}
