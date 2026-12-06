import { RequirementStatus, TestStatus } from '../domain/types';

export const colors = {
  primary: '#3949AB',
  primarySoft: '#E8EAF6',
  bg: '#F5F6FA',
  card: '#FFFFFF',
  text: '#1F2333',
  muted: '#6B7083',
  border: '#E1E3EC',
  success: '#2E7D32',
  successSoft: '#E8F5E9',
  danger: '#C62828',
  dangerSoft: '#FFEBEE',
  warning: '#E65100',
  warningSoft: '#FFF3E0',
  neutral: '#616161',
  neutralSoft: '#EEEEEE',
};

export const requirementStatusColors: Record<RequirementStatus, { fg: string; bg: string }> = {
  PASSING: { fg: colors.success, bg: colors.successSoft },
  FAILING: { fg: colors.danger, bg: colors.dangerSoft },
  NOT_RUN: { fg: colors.neutral, bg: colors.neutralSoft },
  UNCOVERED: { fg: colors.warning, bg: colors.warningSoft },
};

export const testStatusColors: Record<TestStatus, { fg: string; bg: string }> = {
  PASSED: { fg: colors.success, bg: colors.successSoft },
  FAILED: { fg: colors.danger, bg: colors.dangerSoft },
  NOT_RUN: { fg: colors.neutral, bg: colors.neutralSoft },
};
