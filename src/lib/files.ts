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

/** Eski uygulama klasörünü gösteren kayıtlı adresi güncel klasöre çevirir. */
export function relocateImage(uri: string): string {
  if (!isNative || !uri.includes('/images/')) return uri;
  try {
    const moved = new File(imagesDir(), uri.slice(uri.lastIndexOf('/') + 1));
    return moved.exists ? moved.uri : uri;
  } catch {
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

/** Web önizlemesinde görseller tarayıcı deposuna yazıldığı için küçültülür. */
function shrinkForWeb(uri: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => resolve(uri);
    img.src = uri;
  });
}

type PickOptions = { /** Profil fotoğrafı için kare kırpma */ square?: boolean };

async function launch(source: 'camera' | 'library', { square }: PickOptions): Promise<string | undefined> {
  // Tarayıcıda izin istenmez; kamera/dosya penceresi dokunuşun hemen ardından açılmalıdır
  if (source === 'camera' && isNative) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Kamera izni gerekli', 'Fotoğraf çekebilmek için Ayarlar’dan MYcar’a kamera izni ver.');
      return;
    }
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.6,
    allowsEditing: square,
    aspect: square ? [1, 1] : undefined,
    cameraType: ImagePicker.CameraType.back,
  };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return;
  return isNative ? persist(result.assets[0].uri) : shrinkForWeb(result.assets[0].uri);
}

/** Doğrudan kamerayı açar; fiş gibi o an çekilen görseller için. */
export function takePhoto(): Promise<string | undefined> {
  return launch('camera', {}).catch(() => {
    Alert.alert('Kamera açılamadı', 'Bu cihazda kamera kullanılamıyor.');
    return undefined;
  });
}

/** Kullanıcıya "Fotoğraf çek / Galeriden seç" seçeneği sunar. */
export function pickImage(options: PickOptions = {}): Promise<string | undefined> {
  if (!isNative) return launch('library', options);
  return new Promise((resolve) => {
    Alert.alert('Görsel ekle', undefined, [
      { text: 'Fotoğraf çek', onPress: () => launch('camera', options).then(resolve, () => resolve(undefined)) },
      { text: 'Galeriden seç', onPress: () => launch('library', options).then(resolve, () => resolve(undefined)) },
      { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(undefined) },
    ], { cancelable: true, onDismiss: () => resolve(undefined) });
  });
}
