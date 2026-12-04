import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Stack, ThemeProvider, DefaultTheme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { View, ActivityIndicator, Platform } from 'react-native';
import { initDatabase } from '@/db/client';
import { useDataRevision } from '@/db/data-revision';
import { AlarmRingingModal } from '@/features/task-manager/presentation/components/alarm-ringing-modal';
import { CalendarReminderSync } from '@/features/agenda/presentation/components/calendar-reminder-sync';
import { PrayerReminderSync } from '@/features/prayer-times/presentation/components/prayer-reminder-sync';
import { ManagedAlarmSync } from '@/features/task-manager/presentation/components/managed-alarm-sync';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { botanical } from '@/features/tasks/presentation/components/botanical-tokens';
import { AppText, Button, Screen } from '@/shared/ui';
import { readMigrationBackup, saveBackupFile } from '@/features/settings/data/services/backup-file.service';
import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Figtree_800ExtraBold } from '@expo-google-fonts/figtree/800ExtraBold';
import { useFonts } from 'expo-font';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';

// Keep the splash screen visible while initializing local database
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const dataRevision = useDataRevision();
  const reducedMotion = useReducedMotion();
  const [isReady, setIsReady] = useState(false);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);

  const setupApp = useCallback(async () => {
    setDatabaseError(null);
    try {
      await initDatabase();
      setIsReady(true);
    } catch (error) {
      console.error('[RootLayout] Database initialization failed:', error);
      setDatabaseError(error instanceof Error ? error.message : 'Database gagal diinisialisasi.');
    }
  }, []);
  useEffect(() => {
    setupApp();
  }, [setupApp]);

  const [fontsLoaded, fontError] = useFonts({
    Fredoka_500Medium,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    if ((isReady || databaseError) && (fontsLoaded || fontError)) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady, databaseError, fontsLoaded, fontError]);

  const navigationTheme = useMemo(
    () => ({
      ...DefaultTheme,
      dark: false,
      colors: {
        ...DefaultTheme.colors,
        background: botanical.ivory,
        card: botanical.ivoryCard,
        text: botanical.ink,
        border: botanical.ivoryLine,
        primary: botanical.petrol,
        notification: botanical.teal,
      },
    }),
    []
  );

  if (databaseError && (fontsLoaded || fontError)) {
    return <Screen contentContainerStyle={{ justifyContent: 'center' }}>
      <AppText accessibilityRole="header" variant="headlineSmall">Data belum dapat dibuka</AppText>
      <AppText>Inisialisasi database gagal. Data tidak dihapus. Coba buka kembali sebelum melanjutkan.</AppText>
      <AppText>{databaseError}</AppText>
      <Button title="Coba lagi" onPress={setupApp} />
      <Button title="Simpan salinan pemulihan" variant="outlined" onPress={async () => {
        try {
          const json = await readMigrationBackup();
          if (!json) { setRecoveryMessage('Salinan pra-migrasi belum tersedia. Database asli tetap dipertahankan.'); return; }
          await saveBackupFile(json);
          setRecoveryMessage('Arsip pra-migrasi disiapkan. Data yang valid dapat dipulihkan lewat Pengaturan; data bermasalah perlu diperiksa terlebih dahulu.');
        } catch { setRecoveryMessage('Salinan belum dapat diekspor. Database asli tetap dipertahankan.'); }
      }} />
      {recoveryMessage && <AppText>{recoveryMessage}</AppText>}
    </Screen>;
  }
  if (!isReady || !(fontsLoaded || fontError)) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: botanical.ivory,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color={botanical.petrol} />
      </View>
    );
  }

  // Transisi push bergaya iOS (paralaks halus) juga di Android; layar "buat baru"
  // muncul dari bawah agar terasa seperti lembar kerja, bukan halaman biasa.
  const pushAnimation = reducedMotion
    ? 'none'
    : Platform.OS === 'android'
      ? 'ios_from_right'
      : 'default';
  const createAnimation = reducedMotion ? 'none' : 'fade_from_bottom';
  const createOptions = { animation: createAnimation } as const;

  return (
    <ThemeProvider value={navigationTheme}>
      <Stack
        key={dataRevision}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: botanical.ivory },
          animation: pushAnimation,
          animationMatchesGesture: true,
          fullScreenGestureEnabled: true,
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="focus"
          options={{ animation: reducedMotion ? 'none' : 'fade_from_bottom' }}
        />
        <Stack.Screen name="tasks/[id]" />
        <Stack.Screen name="tasks/new" options={createOptions} />
        <Stack.Screen name="targets/[id]" />
        <Stack.Screen name="targets/new" options={createOptions} />
        <Stack.Screen name="projects/[id]" />
        <Stack.Screen name="projects/new" options={createOptions} />
        <Stack.Screen name="agenda/new" options={createOptions} />
        <Stack.Screen name="today/new" options={createOptions} />
        <Stack.Screen name="task-manager" />
        <Stack.Screen name="task-manager/new" options={createOptions} />
        <Stack.Screen name="review" />
        <Stack.Screen name="notes" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="reminders" />
        <Stack.Screen name="settings" />
        <Stack.Screen
          name="quick-add"
          options={{
            presentation: 'transparentModal',
            animation: reducedMotion ? 'none' : 'fade',
            animationDuration: 200,
          }}
        />
      </Stack>
      <AlarmRingingModal key={'alarm-' + dataRevision} />
      <CalendarReminderSync key={'reminders-' + dataRevision} />
      <PrayerReminderSync key={'prayer-reminders-' + dataRevision} />
      <ManagedAlarmSync key={'managed-reminders-' + dataRevision} />
    </ThemeProvider>
  );
}
