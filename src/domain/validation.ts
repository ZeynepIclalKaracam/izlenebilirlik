import { PRIORITIES, Priority } from './types';

/** Kullanıcı girdisi kurallara uymadığında fırlatılır; `field` hatanın gösterileceği alandır. */
export class ValidationError extends Error {
  constructor(public field: string, message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export const CODE_PATTERN = /^[A-Z]{2,5}-\d{1,4}$/;

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

function checkTitle(title: string): void {
  if (!title.trim()) throw new ValidationError('title', 'Başlık boş olamaz');
}

function checkCode(rawCode: string, existingCodes: string[]): void {
  const code = normalizeCode(rawCode);
  if (!CODE_PATTERN.test(code)) {
    throw new ValidationError('code', 'Kod formatı geçersiz (örn. GR-01)');
  }
  if (existingCodes.some((c) => normalizeCode(c) === code)) {
    throw new ValidationError('code', 'Bu kod bu projede zaten kullanılıyor');
  }
}

export function validateRequirementInput(
  input: { code: string; title: string; priority: string },
  existingCodes: string[],
): void {
  checkCode(input.code, existingCodes);
  checkTitle(input.title);
  if (!PRIORITIES.includes(input.priority as Priority)) {
    throw new ValidationError('priority', 'Geçersiz öncelik');
  }
}

export function validateTestCaseInput(
  input: { code: string; title: string },
  existingCodes: string[],
): void {
  checkCode(input.code, existingCodes);
  checkTitle(input.title);
}

export function validateProjectInput(input: { name: string }): void {
  if (!input.name.trim()) throw new ValidationError('name', 'Proje adı boş olamaz');
}
