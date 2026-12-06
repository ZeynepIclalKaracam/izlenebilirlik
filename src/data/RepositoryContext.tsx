import { openDatabaseAsync } from 'expo-sqlite';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '../ui/theme';
import { TraceRepository } from './repository';
import { migrate } from './schema';
import { seedIfEmpty } from './seed';
import { expoExecutor } from './sql';

export const RepositoryContext = createContext<TraceRepository | null>(null);

export function useRepository(): TraceRepository {
  const repo = useContext(RepositoryContext);
  if (!repo) throw new Error('RepositoryProvider bulunamadı');
  return repo;
}

/** Veritabanını açar, şemayı kurar, gerekirse örnek veriyi yükler; hazır olana kadar yükleniyor göstergesi çizer. */
export function RepositoryProvider({ children }: { children: ReactNode }) {
  const [repo, setRepo] = useState<TraceRepository | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const db = expoExecutor(await openDatabaseAsync('izlenebilirlik.db'));
        await migrate(db);
        const r = new TraceRepository(db);
        await seedIfEmpty(r);
        setRepo(r);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Veritabanı açılamadı: {error}</Text>
      </View>
    );
  }
  if (!repo) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  return <RepositoryContext.Provider value={repo}>{children}</RepositoryContext.Provider>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg },
  error: { color: colors.danger, textAlign: 'center' },
});
