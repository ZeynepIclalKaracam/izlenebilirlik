export type Priority = 'MUST' | 'SHOULD' | 'COULD' | 'WONT';
export type TestStatus = 'PASSED' | 'FAILED' | 'NOT_RUN';
export type RequirementStatus = 'UNCOVERED' | 'FAILING' | 'NOT_RUN' | 'PASSING';

export const PRIORITIES: Priority[] = ['MUST', 'SHOULD', 'COULD', 'WONT'];
export const TEST_STATUSES: TestStatus[] = ['PASSED', 'FAILED', 'NOT_RUN'];

export interface Project {
  id: number;
  name: string;
  description: string;
  createdAt: string;
}

export interface Requirement {
  id: number;
  projectId: number;
  code: string;
  title: string;
  description: string;
  priority: Priority;
  createdAt: string;
}

export interface TestCase {
  id: number;
  projectId: number;
  code: string;
  title: string;
  steps: string;
  expected: string;
  status: TestStatus;
  lastRunAt: string | null;
}

export interface Link {
  requirementId: number;
  testCaseId: number;
}
