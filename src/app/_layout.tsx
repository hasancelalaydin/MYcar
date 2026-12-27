import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { StoreProvider, useStore } from '@/lib/store';
import { colors } from '@/theme';

// Beklenmedik bir hata uygulamayı kapatmak yerine yeniden deneme ekranı gösterir
export { ErrorBoundary } from 'expo-router';

// Bir ekran doğrudan açılsa bile (bildirim, bağlantı, tarayıcıda sayfa yenileme) altında sekmeler olsun; geri tuşu hep çalışsın
export const unstable_settings = { anchor: '(tabs)' };

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.primary, background: colors.bg, card: colors.card, text: colors.text, border: colors.border },
};

function RootStack() {
  const { ready } = useStore();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerBackButtonDisplayMode: 'minimal',
        // iOS 26+: başlık varsayılan olarak yarı saydam; içerik altına girmesin diye düz renk veriyoruz.
        headerTransparent: false,
        headerStyle: { backgroundColor: colors.card },
        contentStyle: { backgroundColor: colors.bg },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Geri' }} />
      <Stack.Screen name="arac/ekle" options={{ title: 'Araç Ekle' }} />
      <Stack.Screen name="bakim/ekle" options={{ title: 'Bakım / Onarım Kaydı' }} />
      <Stack.Screen name="yakit/ekle" options={{ title: 'Yakıt Alımı' }} />
      <Stack.Screen name="belge/ekle" options={{ title: 'Hatırlatıcı' }} />
      <Stack.Screen name="park" options={{ title: 'Park Yerim' }} />
      <Stack.Screen name="analiz" options={{ title: 'Akıllı Analiz' }} />
      <Stack.Screen name="asistan" options={{ title: 'Yapay Zekâ Asistanı' }} />
      <Stack.Screen name="ayarlar" options={{ title: 'Ayarlar' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>
        <StoreProvider>
          <StatusBar style="dark" />
          <RootStack />
        </StoreProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
