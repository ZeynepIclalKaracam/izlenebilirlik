import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { RepositoryContext } from '../../data/RepositoryContext';
import { TraceRepository } from '../../data/repository';
import { createTestRepository } from '../../data/__tests__/helpers/sqljsExecutor';
import RequirementDetailScreen from '../RequirementDetailScreen';

let mockParams: Record<string, string> = {};
const mockFocusCallbacks = new Set<() => unknown>();

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  return {
    router: { back: jest.fn(), push: jest.fn() },
    useLocalSearchParams: () => mockParams,
    Stack: { Screen: () => null },
    // Gerçek odak olayı yerine: ilk çizimde çalışır, testte elle "yeniden odaklanma" tetiklenebilir.
    useFocusEffect: (cb: () => unknown) => {
      React.useEffect(() => {
        mockFocusCallbacks.add(cb);
        cb();
        return () => mockFocusCallbacks.delete(cb);
      }, [cb]);
    },
  };
});

describe('RequirementDetailScreen (ekran + gerçek SQLite)', () => {
  let repo: TraceRepository;
  let testId: number;

  beforeEach(async () => {
    mockFocusCallbacks.clear();
    repo = await createTestRepository();
    const projectId = (await repo.createProject({ name: 'Demo', description: '' })).id;
    const r = await repo.saveRequirement({ projectId, code: 'GR-01', title: 'Giriş', description: '', priority: 'MUST' });
    testId = (await repo.saveTestCase({ projectId, code: 'TC-01', title: 'Giriş testi', steps: '', expected: '', status: 'NOT_RUN' })).id;
    mockParams = { projectId: String(projectId), id: String(r.id) };
  });

  const renderScreen = () =>
    render(
      <RepositoryContext.Provider value={repo}>
        <RequirementDetailScreen />
      </RepositoryContext.Provider>,
    );

  it('ekrana geri dönülünce kaydedilmemiş seçim kaybolmaz', async () => {
    await renderScreen();
    await fireEvent.press(await screen.findByRole('checkbox'));
    expect(screen.getByText('Bağlantıları Kaydet')).toBeTruthy();

    await act(async () => {
      mockFocusCallbacks.forEach((cb) => cb());
    });

    expect(screen.getByRole('checkbox').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByText('Bağlantıları Kaydet')).toBeTruthy();
  });

  it('kaydet düğmesine art arda basılınca bağlantılar bir kez kaydedilir', async () => {
    let finish!: () => void;
    const spy = jest
      .spyOn(repo, 'setLinksForRequirement')
      .mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)));
    await renderScreen();
    await fireEvent.press(await screen.findByRole('checkbox'));
    const button = screen.getByText('Bağlantıları Kaydet');
    // Hızlı çift dokunuş: ilk kayıt bitmeden ikinci basış.
    const first = fireEvent.press(button);
    const second = fireEvent.press(button);
    await act(async () => {
      await Promise.resolve();
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(Number(mockParams.id), [testId]);
    finish();
    await first;
    await second;
  });
});
