import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ReactElement } from 'react';
import { RepositoryContext } from '../../data/RepositoryContext';
import { TraceRepository } from '../../data/repository';
import { createTestRepository } from '../../data/__tests__/helpers/sqljsExecutor';
import ProjectsScreen from '../ProjectsScreen';

const mockParams: Record<string, string> = {};

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  return {
    router: { back: jest.fn(), push: jest.fn() },
    useLocalSearchParams: () => mockParams,
    Stack: { Screen: () => null },
    useFocusEffect: (cb: () => unknown) => React.useEffect(() => cb(), [cb]),
  };
});

/** Kayıt düğmesine, ilk kayıt bitmeden iki kez basar (hızlı çift dokunuş). */
async function doubleTap(label: string) {
  const button = screen.getByText(label);
  const first = fireEvent.press(button);
  const second = fireEvent.press(button);
  await act(async () => {
    await Promise.all([first, second]);
  });
}

describe('Projeler ekranında çift gönderim koruması', () => {
  let repo: TraceRepository;
  const renderWith = (ui: ReactElement) =>
    render(<RepositoryContext.Provider value={repo}>{ui}</RepositoryContext.Provider>);

  beforeEach(async () => {
    repo = await createTestRepository();
  });

  it('Projeler: Kaydet’e çift dokunmak tek proje oluşturur', async () => {
    await renderWith(<ProjectsScreen />);
    await fireEvent.press(await screen.findByText('+ Yeni Proje'));
    await fireEvent.changeText(screen.getByLabelText('Proje adı'), 'Demo');
    await doubleTap('Kaydet');
    expect(await repo.listProjects()).toHaveLength(1);
  });
});
