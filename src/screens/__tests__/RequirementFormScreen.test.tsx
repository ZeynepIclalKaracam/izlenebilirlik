import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { RepositoryContext } from '../../data/RepositoryContext';
import { TraceRepository } from '../../data/repository';
import { createTestRepository } from '../../data/__tests__/helpers/sqljsExecutor';
import RequirementFormScreen from '../RequirementFormScreen';

const mockBack = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-router', () => ({
  router: { back: () => mockBack() },
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}));

describe('RequirementFormScreen (ekran + gerçek SQLite)', () => {
  let repo: TraceRepository;
  let projectId: number;

  beforeEach(async () => {
    mockBack.mockClear();
    repo = await createTestRepository();
    projectId = (await repo.createProject({ name: 'Demo', description: '' })).id;
    mockParams = { projectId: String(projectId) };
  });

  const renderScreen = () =>
    render(
      <RepositoryContext.Provider value={repo}>
        <RequirementFormScreen />
      </RepositoryContext.Provider>,
    );

  it('geçersiz kodda alan altında hata gösterir ve kaydetmez', async () => {
    await renderScreen();
    await fireEvent.changeText(await screen.findByLabelText('Kod'), 'XX');
    await fireEvent.changeText(screen.getByLabelText('Başlık'), 'Giriş');
    await fireEvent.press(screen.getByText('Kaydet'));
    expect(await screen.findByText('Kod formatı geçersiz (örn. GR-01)')).toBeTruthy();
    expect(await repo.listRequirements(projectId)).toHaveLength(0);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('geçerli girdide kaydedip geri döner', async () => {
    await renderScreen();
    await fireEvent.changeText(await screen.findByLabelText('Kod'), 'gr-01');
    await fireEvent.changeText(screen.getByLabelText('Başlık'), 'Giriş');
    await fireEvent.press(screen.getByText('Kaydet'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    const [saved] = await repo.listRequirements(projectId);
    expect(saved.code).toBe('GR-01');
    expect(saved.priority).toBe('MUST');
  });

  it('düzenleme modunda mevcut değerleri doldurur', async () => {
    const r = await repo.saveRequirement({ projectId, code: 'GR-05', title: 'Rapor', description: '', priority: 'COULD' });
    mockParams = { projectId: String(projectId), id: String(r.id) };
    await renderScreen();
    expect(await screen.findByDisplayValue('GR-05')).toBeTruthy();
    expect(screen.getByDisplayValue('Rapor')).toBeTruthy();
  });
});
