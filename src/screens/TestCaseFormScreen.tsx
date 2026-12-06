import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useRepository } from '../data/RepositoryContext';
import { TestStatus } from '../domain/types';
import { ValidationError } from '../domain/validation';
import { Button, TextField } from '../ui/components';
import { confirm, showError } from '../ui/hooks';

type Errors = Partial<Record<'code' | 'title', string>>;

export default function TestCaseFormScreen() {
  const repo = useRepository();
  const params = useLocalSearchParams<{ projectId: string; id?: string }>();
  const projectId = Number(params.projectId);
  const id = params.id ? Number(params.id) : undefined;

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [steps, setSteps] = useState('');
  const [expected, setExpected] = useState('');
  const [status, setStatus] = useState<TestStatus>('NOT_RUN');
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!id) return;
    repo
      .getTestCase(id)
      .then((t) => {
        if (!t) return;
        setCode(t.code);
        setTitle(t.title);
        setSteps(t.steps);
        setExpected(t.expected);
        setStatus(t.status);
      })
      .catch(() => showError('Test senaryosu yüklenemedi'));
  }, [id, repo]);

  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const save = async () => {
    if (savingRef.current) return; // çift dokunuşta ikinci kayıt başlamaz
    savingRef.current = true;
    setSaving(true);
    try {
      await repo.saveTestCase({ id, projectId, code, title, steps, expected, status });
      router.back();
    } catch (e) {
      if (e instanceof ValidationError) setErrors({ [e.field]: e.message });
      else showError('İşlem kaydedilemedi');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const remove = () =>
    confirm('Test silinsin mi?', `${code} ve gereksinim bağlantıları silinecek.`, async () => {
      try {
        await repo.deleteTestCase(id!);
        router.back();
      } catch {
        showError('Test silinemedi');
      }
    });

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: id ? 'Testi Düzenle' : 'Yeni Test Senaryosu' }} />
      <TextField label="Kod" placeholder="TC-01" autoCapitalize="characters" value={code} onChangeText={setCode} error={errors.code} />
      <TextField label="Başlık" value={title} onChangeText={setTitle} error={errors.title} />
      <TextField label="Adımlar" value={steps} onChangeText={setSteps} multiline />
      <TextField label="Beklenen sonuç" value={expected} onChangeText={setExpected} multiline />
      <Button title="Kaydet" onPress={save} disabled={saving} style={{ marginTop: 8 }} />
      {id ? <Button title="Testi Sil" variant="danger" onPress={remove} style={{ marginTop: 10 }} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ container: { padding: 16 } });
