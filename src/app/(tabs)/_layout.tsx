import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { energyWords } from '@/lib/knowledge';
import { useStore } from '@/lib/store';
import { colors } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function tabIcon(name: IconName, active: IconName) {
  return function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
    return <Ionicons name={focused ? active : name} size={size} color={color as string} />;
  };
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { activeVehicle } = useStore();
  const electric = activeVehicle?.fuelType === 'elektrik';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        // Etiketlerin kesilmemesi için sabit satır yüksekliği ve yeterli bar yüksekliği
        tabBarLabelStyle: { fontSize: 11, lineHeight: 14, fontWeight: '600', marginTop: 2, flexShrink: 0 },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 62 + insets.bottom,
          paddingBottom: insets.bottom + 4,
        },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Ana Sayfa', tabBarIcon: tabIcon('home-outline', 'home') }} />
      <Tabs.Screen name="bakim" options={{ title: 'Bakım', tabBarIcon: tabIcon('construct-outline', 'construct') }} />
      <Tabs.Screen
        name="yakit"
        options={{
          title: energyWords(activeVehicle?.fuelType ?? 'benzin').noun,
          tabBarIcon: electric ? tabIcon('flash-outline', 'flash') : tabIcon('water-outline', 'water'),
        }}
      />
      <Tabs.Screen name="belgeler" options={{ title: 'Hatırlatıcı', tabBarIcon: tabIcon('notifications-outline', 'notifications') }} />
      <Tabs.Screen name="araclarim" options={{ title: 'Araçlarım', tabBarIcon: tabIcon('car-sport-outline', 'car-sport') }} />
    </Tabs>
  );
}
