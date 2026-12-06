import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useRepository } from '../data/RepositoryContext';
import { PRIORITY_LABELS } from '../domain/labels';
import { PRIORITIES, Priority } from '../domain/types';
import { ValidationError } from '../domain/validation';
import { Button, Segmented, TextField } from '../ui/components';
import { showError } from '../ui/hooks';

type Errors = Partial<Record<'code' | 'title' | 'priority', string>>;

export default function RequirementFormScreen() {
  const repo = useRepository();
  const params = useLocalSearchParams<{ projectId: string; id?: string }>();
  const projectId = Number(params.projectId);
  const id = params.id ? Number(params.id) : undefined;

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('MUST');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    repo.getRequirement(id).then((r) => {
      if (!r) return;
      setCode(r.code);
      setTitle(r.title);
      setDescription(r.description);
      setPriority(r.priority);
    }).catch(() => showError('Gereksinim yüklenemedi'));
  }, [id, repo]);

  const savingRef = useRef(false);

  const save = async () => {
    if (savingRef.current) return; // çift dokunuşta ikinci kayıt başlamaz
    savingRef.current = true;
    setSaving(true);
    try {
      await repo.saveRequirement({ id, projectId, code, title, description, priority });
      router.back();
    } catch (e) {
      if (e instanceof ValidationError) setErrors({ [e.field]: e.message });
      else showError('İşlem kaydedilemedi');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: id ? 'Gereksinimi Düzenle' : 'Yeni Gereksinim' }} />
      <TextField
        label="Kod"
        placeholder="GR-01"
        autoCapitalize="characters"
        value={code}
        onChangeText={setCode}
        error={errors.code}
      />
      <TextField label="Başlık" value={title} onChangeText={setTitle} error={errors.title} />
      <TextField label="Açıklama" value={description} onChangeText={setDescription} multiline />
      <Segmented
        label="Öncelik (MoSCoW)"
        options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))}
        value={priority}
        onChange={setPriority}
        error={errors.priority}
      />
      <Button title="Kaydet" onPress={save} disabled={saving} style={{ marginTop: 8 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({ container: { padding: 16 } });
