import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRepository } from '../data/RepositoryContext';
import { ValidationError } from '../domain/validation';
import { Button, Card, EmptyState, TextField } from '../ui/components';
import { confirm, showError, useFocusData } from '../ui/hooks';
import { colors } from '../ui/theme';

export default function ProjectsScreen() {
  const repo = useRepository();
  const { data: projects, reload } = useFocusData(useCallback(() => repo.listProjects(), [repo]));
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nameError, setNameError] = useState<string>();

  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const save = async () => {
    if (savingRef.current) return; // çift dokunuşta ikinci proje oluşmaz
    savingRef.current = true;
    setSaving(true);
    try {
      await repo.createProject({ name, description });
      setName('');
      setDescription('');
      setNameError(undefined);
      setAdding(false);
      reload();
    } catch (e) {
      if (e instanceof ValidationError) setNameError(e.message);
      else showError('Proje kaydedilemedi');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      await repo.deleteProject(id);
      reload();
    } catch {
      showError('Proje silinemedi');
    }
  };

  return (
    <View style={styles.container}>
      {adding ? (
        <Card>
          <TextField label="Proje adı" value={name} onChangeText={setName} error={nameError} autoFocus />
          <TextField label="Açıklama" value={description} onChangeText={setDescription} multiline />
          <View style={styles.row}>
            <Button title="Vazgeç" variant="secondary" onPress={() => setAdding(false)} style={styles.flex} />
            <Button title="Kaydet" onPress={save} disabled={saving} style={styles.flex} />
          </View>
        </Card>
      ) : (
        <Button title="+ Yeni Proje" onPress={() => setAdding(true)} style={{ marginBottom: 12 }} />
      )}

      <FlatList
        data={projects ?? []}
        keyExtractor={(p) => String(p.id)}
        ListEmptyComponent={projects ? <EmptyState text="Henüz proje yok. Yeni bir proje ekleyin." /> : undefined}
        renderItem={({ item }) => (
          <Card
            onPress={() => router.push({ pathname: '/project/[projectId]', params: { projectId: item.id } })}
            onLongPress={() =>
              confirm('Proje silinsin mi?', `"${item.name}" ve tüm gereksinim/testleri silinecek.`, () =>
                remove(item.id),
              )
            }
          >
            <Text style={styles.title}>{item.name}</Text>
            {item.description ? <Text style={styles.desc}>{item.description}</Text> : undefined}
            <Text style={styles.meta}>Oluşturulma: {new Date(item.createdAt).toLocaleDateString('tr-TR')}</Text>
          </Card>
        )}
      />
      <Text style={styles.hint}>Silmek için projeye uzun basın.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  desc: { color: colors.muted, marginTop: 4 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 8 },
  hint: { textAlign: 'center', color: colors.muted, fontSize: 12, paddingTop: 8 },
});
