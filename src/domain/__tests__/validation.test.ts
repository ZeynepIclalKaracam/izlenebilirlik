import {
  ValidationError,
  normalizeCode,
  validateProjectInput,
  validateRequirementInput,
  validateTestCaseInput,
} from '../validation';

function catchError(fn: () => void): ValidationError {
  try {
    fn();
  } catch (e) {
    if (e instanceof ValidationError) return e;
    throw e;
  }
  throw new Error('ValidationError bekleniyordu');
}

describe('normalizeCode', () => {
  it('boşlukları kırpar ve büyük harfe çevirir', () => {
    expect(normalizeCode('  gr-01 ')).toBe('GR-01');
  });
});

describe('validateRequirementInput', () => {
  const valid = { code: 'GR-01', title: 'Giriş yapma', priority: 'MUST' };

  it('geçerli girdiyi kabul eder', () => {
    expect(() => validateRequirementInput(valid, [])).not.toThrow();
  });

  it('küçük harfli ve boşluklu kodu normalize ederek kabul eder', () => {
    expect(() => validateRequirementInput({ ...valid, code: '  gr-01 ' }, [])).not.toThrow();
  });

  it('format dışı kodu reddeder', () => {
    const e = catchError(() => validateRequirementInput({ ...valid, code: 'GR01' }, []));
    expect(e.field).toBe('code');
    expect(e.message).toBe('Kod formatı geçersiz (örn. GR-01)');
  });

  it('aynı projede tekrar eden kodu büyük/küçük harf duyarsız reddeder', () => {
    const e = catchError(() => validateRequirementInput({ ...valid, code: 'gr-01' }, ['GR-01']));
    expect(e.field).toBe('code');
    expect(e.message).toBe('Bu kod bu projede zaten kullanılıyor');
  });

  it('boş başlığı reddeder', () => {
    const e = catchError(() => validateRequirementInput({ ...valid, title: '   ' }, []));
    expect(e.field).toBe('title');
    expect(e.message).toBe('Başlık boş olamaz');
  });

  it('geçersiz önceliği reddeder', () => {
    const e = catchError(() => validateRequirementInput({ ...valid, priority: 'X' }, []));
    expect(e.field).toBe('priority');
    expect(e.message).toBe('Geçersiz öncelik');
  });
});

describe('validateTestCaseInput', () => {
  it('geçerli test girdisini kabul eder', () => {
    expect(() => validateTestCaseInput({ code: 'TC-01', title: 'Giriş testi' }, [])).not.toThrow();
  });

  it('tekrar eden test kodunu reddeder', () => {
    const e = catchError(() => validateTestCaseInput({ code: 'TC-01', title: 'x' }, ['TC-01']));
    expect(e.field).toBe('code');
  });
});

describe('validateProjectInput', () => {
  it('boş proje adını reddeder', () => {
    const e = catchError(() => validateProjectInput({ name: '' }));
    expect(e.field).toBe('name');
    expect(e.message).toBe('Proje adı boş olamaz');
  });
});
