import { Priority, RequirementStatus, TestStatus } from './types';

export const STATUS_LABELS: Record<RequirementStatus, string> = {
  UNCOVERED: 'Kapsanmadı',
  FAILING: 'Başarısız',
  NOT_RUN: 'Çalıştırılmadı',
  PASSING: 'Geçti',
};

export const TEST_STATUS_LABELS: Record<TestStatus, string> = {
  PASSED: 'Geçti',
  FAILED: 'Kaldı',
  NOT_RUN: 'Çalıştırılmadı',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  MUST: 'Must',
  SHOULD: 'Should',
  COULD: 'Could',
  WONT: "Won't",
};
