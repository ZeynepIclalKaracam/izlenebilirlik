import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform } from 'react-native';

/** Ekran her odaklandığında veriyi yeniden yükler (başka ekranda yapılan değişiklik hemen görünür). */
export function useFocusData<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useFocusEffect(
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useCallback(() => {
      let active = true;
      load()
        .then((d) => active && (setData(d), setError(null)))
        .catch((e) => active && setError(e instanceof Error ? e.message : String(e)));
      return () => {
        active = false;
      };
    }, [...deps, version]),
  );

  return { data, error, reload: () => setVersion((v) => v + 1) };
}

/** Onay penceresi; web'de Alert butonları çalışmadığı için window.confirm kullanılır. */
export function confirm(title: string, message: string, onConfirm: () => void, confirmText = 'Sil') {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: confirmText, style: 'destructive', onPress: onConfirm },
  ]);
}

export function showError(message: string) {
  if (Platform.OS === 'web') window.alert(message);
  else Alert.alert('Hata', message);
}
