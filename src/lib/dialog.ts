import { Alert, Platform } from 'react-native';

import { formatNumber } from './format';

/** Platformdan bağımsız onay penceresi (web'de Alert butonları çalışmaz). */
export function confirm(title: string, message: string, okText = 'Sil', destructive = true): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
        { text: okText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** Olağan dışı km girişi için onay ister (ör. fazladan bir sıfır). */
export function confirmKmJump(lastKm: number, km: number): Promise<boolean> {
  return confirm('Kilometreyi kontrol et', `Son bilinen km ${formatNumber(lastKm)}, girdiğin ${formatNumber(km)}. Doğru mu?`, 'Evet, doğru', false);
}

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}
