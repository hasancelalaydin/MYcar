import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Platform } from 'react-native';

import { uid } from './format';

const isNative = Platform.OS !== 'web';

function imagesDir(): Directory {
  const dir = new Directory(Paths.document, 'images');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/** Seçilen görseli uygulamanın kalıcı klasörüne kopyalar (önbellek temizlense de kaybolmaz). */
function persist(uri: string): string {
  if (!isNative) return uri;
  try {
    const src = new File(uri);
    const ext = (uri.split('.').pop() || 'jpg').split('?')[0].toLowerCase();
    const dest = new File(imagesDir(), `${uid()}.${ext.length <= 4 ? ext : 'jpg'}`);
    src.copy(dest);
    return dest.uri;
  } catch (e) {
    console.warn('Görsel kopyalanamadı', e);
    return uri;
  }
}

export function deleteStoredImage(uri?: string) {
  if (!uri || !isNative) return;
  try {
    const f = new File(uri);
    if (f.exists && uri.includes('/images/')) f.delete();
  } catch {
    // dosya zaten yok
  }
}

async function launch(source: 'camera' | 'library'): Promise<string | undefined> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Kamera izni gerekli', 'Fotoğraf çekebilmek için Ayarlar’dan MYcar’a kamera izni ver.');
      return;
    }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return;
  return persist(result.assets[0].uri);
}

/** Kullanıcıya "Fotoğraf çek / Galeriden seç" seçeneği sunar. */
export function pickImage(): Promise<string | undefined> {
  if (!isNative) return launch('library');
  return new Promise((resolve) => {
    Alert.alert('Görsel ekle', undefined, [
      { text: 'Fotoğraf çek', onPress: () => launch('camera').then(resolve, () => resolve(undefined)) },
      { text: 'Galeriden seç', onPress: () => launch('library').then(resolve, () => resolve(undefined)) },
      { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(undefined) },
    ], { cancelable: true, onDismiss: () => resolve(undefined) });
  });
}
