import { router } from 'expo-router';

/** Geçmiş yoksa (ör. bildirimden/bağlantıdan açıldıysa) ana sayfaya döner. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
