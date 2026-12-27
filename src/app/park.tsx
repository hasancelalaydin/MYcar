import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, EmptyState, Field, FormScreen, Icon, IconCircle } from '@/components/ui';
import { formatDateLong, timeAgo, toISODate } from '@/lib/date';
import { confirm, notify } from '@/lib/dialog';
import { pickImage } from '@/lib/files';
import { formatNumber } from '@/lib/format';
import { useStore } from '@/lib/store';
import { colors, radius, space } from '@/theme';

function distanceMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const R = 6371000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function formatDistance(m: number) {
  return m < 1000 ? `${Math.round(m)} m` : `${formatNumber(m / 1000, 1)} km`;
}

async function getPosition(): Promise<Location.LocationObject | undefined> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) {
    notify('Konum izni gerekli', 'Park yerini kaydedebilmek için MYcar’a konum izni ver (Ayarlar > Gizlilik > Konum).');
    return;
  }
  try {
    return await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  } catch {
    const last = await Location.getLastKnownPositionAsync();
    if (last) return last;
    notify('Konum alınamadı', 'GPS’in açık olduğundan emin ol ve açık alanda tekrar dene.');
  }
}

export default function ParkingScreen() {
  const { data, activeVehicle: vehicle, saveParking, clearParking } = useStore();
  const spot = vehicle ? data.parking.find((p) => p.vehicleId === vehicle.id) : undefined;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(spot?.note ?? '');
  const [distance, setDistance] = useState<number>();

  useEffect(() => {
    if (!spot) return;
    let cancelled = false;
    (async () => {
      const perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted) return;
      try {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!cancelled) setDistance(distanceMeters(pos.coords, spot));
      } catch {
        // mesafe gösterilmez
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [spot]);

  if (!vehicle) {
    return (
      <FormScreen>
        <EmptyState icon="car-sport" title="Önce aracını ekle" body="Park yeri her araç için ayrı kaydedilir." action="Araç ekle" onAction={() => router.replace('/arac/ekle')} />
      </FormScreen>
    );
  }

  const saveHere = async () => {
    setBusy(true);
    try {
      const pos = await getPosition();
      if (!pos) return;
      let address: string | undefined;
      try {
        const [geo] = await Location.reverseGeocodeAsync(pos.coords);
        if (geo) address = [geo.street, geo.streetNumber, geo.district, geo.subregion ?? geo.city].filter(Boolean).join(' ');
      } catch {
        // adres bulunamazsa koordinat yeterli
      }
      saveParking({
        vehicleId: vehicle.id,
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        savedAt: new Date().toISOString(),
        address: address || undefined,
        note: note.trim() || undefined,
        photoUri: spot?.photoUri,
      });
      setDistance(0);
    } finally {
      setBusy(false);
    }
  };

  const openMaps = (directions: boolean) => {
    if (!spot) return;
    const { latitude: lat, longitude: lng } = spot;
    const url =
      Platform.OS === 'ios'
        ? directions
          ? `http://maps.apple.com/?daddr=${lat},${lng}&dirflg=w`
          : `http://maps.apple.com/?ll=${lat},${lng}&q=Arac%C4%B1m`
        : directions
          ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`
          : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    Linking.openURL(url).catch(() => notify('Harita açılamadı'));
  };

  const addPhoto = async () => {
    if (!spot) return;
    const uri = await pickImage();
    if (uri) saveParking({ ...spot, photoUri: uri });
  };

  const remove = async () => {
    if (await confirm('Park yerini sil', 'Kayıtlı park konumu silinecek.')) {
      clearParking(vehicle.id);
      setNote('');
      setDistance(undefined);
    }
  };

  return (
    <FormScreen>
      {spot ? (
        <>
          <Card style={{ gap: space.md }}>
            <View style={st.head}>
              <IconCircle name="location" color={colors.white} bg={colors.accent} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={st.title}>Aracın burada</Text>
                <Text style={st.muted}>
                  {timeAgo(spot.savedAt)} · {formatDateLong(toISODate(new Date(spot.savedAt)))}
                </Text>
              </View>
              {distance !== undefined ? (
                <View style={st.distance}>
                  <Text style={st.distanceValue}>{formatDistance(distance)}</Text>
                  <Text style={st.distanceLabel}>uzakta</Text>
                </View>
              ) : null}
            </View>
            <View style={st.addr}>
              <Icon name="navigate-circle-outline" size={18} color={colors.textMuted} />
              <Text style={[st.muted, { flex: 1 }]}>
                {spot.address ?? `${spot.latitude.toFixed(5)}, ${spot.longitude.toFixed(5)}`}
              </Text>
            </View>
            {spot.note ? (
              <View style={st.addr}>
                <Icon name="chatbox-ellipses-outline" size={18} color={colors.textMuted} />
                <Text style={[st.muted, { flex: 1 }]}>{spot.note}</Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button title="Haritada gör" icon="map" variant="secondary" onPress={() => openMaps(false)} style={{ flex: 1 }} />
              <Button title="Yol tarifi" icon="walk" onPress={() => openMaps(true)} style={{ flex: 1 }} />
            </View>
          </Card>

          {spot.photoUri ? (
            <Pressable onPress={addPhoto}>
              <Image source={{ uri: spot.photoUri }} style={st.photo} contentFit="cover" />
            </Pressable>
          ) : (
            <Pressable style={st.upload} onPress={addPhoto}>
              <Icon name="camera-outline" size={22} color={colors.primary} />
              <Text style={st.uploadText}>Kat / blok tabelasının fotoğrafını ekle</Text>
            </Pressable>
          )}
        </>
      ) : (
        <EmptyState
          icon="location"
          title="Park yerini kaydet"
          body="Aracını park ettiğinde bu ekrandan konumunu kaydet. Döndüğünde harita ile kolayca bul."
        />
      )}

      <Field
        label="Not (isteğe bağlı)"
        value={note}
        onChangeText={setNote}
        onEndEditing={() => spot && note.trim() !== (spot.note ?? '') && saveParking({ ...spot, note: note.trim() || undefined })}
        placeholder="ör. AVM otoparkı -2. kat, B blok"
      />
      <Button title={spot ? 'Yeni konumu kaydet' : 'Şu anki konumu kaydet'} icon="locate" onPress={saveHere} loading={busy} />
      {spot ? <Button title="Park yerini sil" variant="danger" icon="trash-outline" onPress={remove} /> : null}
    </FormScreen>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  addr: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  distance: { alignItems: 'flex-end' },
  distanceValue: { fontSize: 18, fontWeight: '800', color: colors.accent },
  distanceLabel: { fontSize: 11, color: colors.textMuted },
  photo: { width: '100%', height: 200, borderRadius: radius.lg, backgroundColor: colors.border },
  upload: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary, borderRadius: radius.lg, paddingVertical: space.lg, alignItems: 'center', gap: 6, backgroundColor: colors.primarySoft },
  uploadText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});
