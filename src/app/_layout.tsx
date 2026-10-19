import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { StoreProvider, useStore } from '@/lib/store';
import { colors } from '@/theme';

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
        contentStyle: { backgroundColor: colors.bg },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="arac/ekle" options={{ title: 'Araç Ekle' }} />
      <Stack.Screen name="bakim/ekle" options={{ title: 'Bakım / Onarım Kaydı' }} />
      <Stack.Screen name="yakit/ekle" options={{ title: 'Yakıt Alımı' }} />
      <Stack.Screen name="belge/ekle" options={{ title: 'Hatırlatıcı' }} />
      <Stack.Screen name="park" options={{ title: 'Park Yerim' }} />
      <Stack.Screen name="analiz" options={{ title: 'Akıllı Analiz' }} />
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
