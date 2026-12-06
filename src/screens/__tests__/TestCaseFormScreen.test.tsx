import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ReactElement } from 'react';
import { RepositoryContext } from '../../data/RepositoryContext';
import { TraceRepository } from '../../data/repository';
import { createTestRepository } from '../../data/__tests__/helpers/sqljsExecutor';
import TestCaseFormScreen from '../TestCaseFormScreen';

let mockParams: Record<string, string> = {};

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

describe('Test formunda çift gönderim koruması', () => {
  let repo: TraceRepository;
  const renderWith = (ui: ReactElement) =>
    render(<RepositoryContext.Provider value={repo}>{ui}</RepositoryContext.Provider>);

  beforeEach(async () => {
    repo = await createTestRepository();
  });

  it('Test formu: Kaydet’e çift dokunmak tek kayıt isteği gönderir', async () => {
    const projectId = (await repo.createProject({ name: 'Demo', description: '' })).id;
    mockParams = { projectId: String(projectId) };
    const spy = jest.spyOn(repo, 'saveTestCase');
    await renderWith(<TestCaseFormScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Kod'), 'TC-01');
    await fireEvent.changeText(screen.getByLabelText('Başlık'), 'Giriş');
    await doubleTap('Kaydet');
    expect(spy).toHaveBeenCalledTimes(1);
    expect(await repo.listTestCases(projectId)).toHaveLength(1);
  });
});
