import { useState, useEffect, useCallback, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import { router } from 'expo-router';
import { notifyDataRestored } from '@/db/data-revision';
import { syncCalendarReminders } from '@/features/agenda/data/services/calendar-reminder.service';
import {
  PrayerNotificationService,
  syncPrayerRemindersWithReader,
  toPrayerReminderConfig,
} from '@/features/prayer-times/data/services/prayer-notification.service';
import {
  managedTaskRepository,
  resetAlarmRuntimeState,
} from '@/features/task-manager/data/repositories/managed-task.repository';
import { parseBackup, summarizeBackup } from '../../data/backup-format';
import { pickBackupFile, saveBackupFile, saveRecoveryBackup, readRecoveryBackup } from '../../data/services/backup-file.service';
import type {
  UserSettingsEntity,
  DatabaseStats,
} from '../../domain/entities/settings.entity';
import { DEFAULT_SETTINGS } from '../../domain/entities/settings.entity';
import { settingsRepository } from '../../data/repositories/settings.repository.impl';

export function useSettings() {
  const [settings, setSettings] = useState<UserSettingsEntity>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<DatabaseStats>({
    targetsCount: 0,
    tasksCount: 0,
    focusSessionsCount: 0,
    agendaEventsCount: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const settingsVersion = useRef(0);
  const settingsSaveQueue = useRef<Promise<void>>(Promise.resolve());
  const pendingSaves = useRef(0);
  const busy = useRef(false);
  const mounted = useRef(true);
  const [backupBusy, setBackupBusy] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<{ json: string; summary: ReturnType<typeof summarizeBackup> } | null>(null);
  const [recoveryAvailable, setRecoveryAvailable] = useState(false);

  const loadData = useCallback(async () => {
    const version = settingsVersion.current;
    try {
      const [currentSettings, currentStats] = await Promise.all([
        settingsRepository.getSettings(),
        settingsRepository.getDatabaseStats(),
      ]);
      if (version === settingsVersion.current) {
        setSettings(currentSettings);
        setSettingsError(null);
      }
      setStats(currentStats);
    } catch (err) {
      if (version === settingsVersion.current) setSettingsError('Pengaturan belum dapat dimuat. ' + (err instanceof Error ? err.message : 'Coba lagi.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  // refresh eksplisit menyalakan loading; loader sendiri tidak mengubah state sinkron di effect
  const refresh = useCallback(async () => {
    setIsLoading(true);
    await loadData();
  }, [loadData]);

  useEffect(() => {
    mounted.current = true;
    loadData();
    readRecoveryBackup().then(json => { if (mounted.current) setRecoveryAvailable(json !== null); }).catch(() => {});
    return () => { mounted.current = false; };
  }, [loadData]);

  const updateSetting = (partial: Partial<UserSettingsEntity>): Promise<boolean> => {
    settingsVersion.current++;
    pendingSaves.current++;
    setIsSavingSettings(true);
    setSettingsError(null);
    const save = settingsSaveQueue.current.then(async () => {
      settingsVersion.current++;
      try {
        const updated = await settingsRepository.saveSettings(partial);
        settingsVersion.current++;
        setSettings(updated);
        setSettingsError(null);
        const touchedPrayer =
          partial.prayerReminderEnabled !== undefined ||
          partial.prayerReminderMinutesBefore !== undefined ||
          partial.prayerReminderKeys !== undefined ||
          partial.prayerCity !== undefined ||
          partial.prayerLatitude !== undefined ||
          partial.prayerLongitude !== undefined;
        if (touchedPrayer) {
          void PrayerNotificationService.reconcilePrayerReminders(
            toPrayerReminderConfig(updated),
            partial.prayerReminderEnabled === true
          );
        }
        return true;
      } catch (err) {
        settingsVersion.current++;
        setSettingsError('Perubahan pengaturan belum tersimpan. ' + (err instanceof Error ? err.message : 'Coba lagi.'));
        return false;
      } finally {
        pendingSaves.current--;
        setIsSavingSettings(pendingSaves.current > 0);
      }
    });
    settingsSaveQueue.current = save.then(() => {});
    return save;
  };

  const runBackupAction = async (action: string, work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    if (mounted.current) {
      setBackupBusy(action);
      setBackupError(null);
      setBackupNotice(null);
    }
    try {
      await work();
    } catch (err) {
      if (mounted.current) {
        setBackupError(err instanceof Error ? err.message : 'Operasi cadangan gagal. Silakan coba lagi.');
      }
    } finally {
      busy.current = false;
      if (mounted.current) setBackupBusy(null);
    }
  };

  const exportBackup = () => runBackupAction('export', async () => {
    await saveBackupFile(await settingsRepository.exportBackupJson());
    setBackupNotice('Berkas telah disiapkan. Pastikan cadangan disimpan di lokasi pilihanmu sebelum menghapus aplikasi.');
  });
  const inspectBackup = () => runBackupAction('pick', async () => {
    const json = await pickBackupFile();
    if (json !== null) setPendingBackup({ json, summary: summarizeBackup(parseBackup(json)) });
  });
  const exportRecovery = () => runBackupAction('recovery', async () => {
    const json = await readRecoveryBackup();
    if (!json) throw new Error('Cadangan sebelum pemulihan belum tersedia.');
    await saveBackupFile(json);
  });
  const restoreBackup = () => runBackupAction('restore', async () => {
    if (!pendingBackup) return;
    parseBackup(pendingBackup.json);
    const safety = await settingsRepository.exportBackupJson();
    await saveRecoveryBackup(safety);
    setRecoveryAvailable(true);
    await settingsRepository.restoreBackupJson(pendingBackup.json, safety);
    resetAlarmRuntimeState?.();
    router.replace('/(tabs)');
    notifyDataRestored();
    // Everything after commit is feedback/side effects; failure here must never claim a rolled-back restore.
    let remindersReady = false;
    try {
      await managedTaskRepository.syncAlarms();
      remindersReady = await syncCalendarReminders();
      await syncPrayerRemindersWithReader(() => settingsRepository.getSettings(), false);
    } catch { /* reported below */ }
    const message = 'Data berhasil dipulihkan. Cadangan data sebelumnya tersedia di Pengaturan. Berkas lagu kustom tidak ikut dicadangkan; pilih ulang jika tidak tersedia di perangkat ini.'
      + (remindersReady ? '' : ' Pengingat belum dapat diselaraskan; periksa izin dan jadwal agenda di perangkat.');
    if (Platform.OS === 'web') window.alert(message);
    else Alert.alert('Pemulihan selesai', message);
  });

  return {
    settings,
    stats,
    isLoading,
    settingsError, isSavingSettings,
    backupBusy, backupError, backupNotice, pendingBackup, recoveryAvailable,
    closeBackup: () => { if (!busy.current) { setPendingBackup(null); setBackupError(null); } },
    updateSetting,
    exportBackup, inspectBackup, restoreBackup, exportRecovery,
    refresh,
  };
}
